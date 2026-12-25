/**
 * King's College Circle since the cars went below ground in 2024: granite in purple, green and grey, the colours of the slates on University College, winds round the
 * great lawn; beds, seats, posts with lights, a glass house and three open stairs lead down to the garage. After photographs, the architects' account and OpenStreetMap.
 */
import { Geo, m4, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { TAU, beam, clean, lookFrom, pathOffset, rail, ringArea, ringOffset, sweep } from './kit.ts';
import { L } from './mats.ts';
import { pane } from './panes.ts';
import { APRON, CIRCLE_BEDS, PAVILION, PAVING, POSTS, SEATS, STAIRS, TABLES } from './uoft-circle-plan.ts';
import type { LandmarkDef, PropLight } from './types.ts';

const OX = -304, OZ = 740, G = 0.15, FLOOR = G + 0.016, DEEP = 4.2;
const SETTS = defineMaterial('lm.ut.setts', { color: [0.47, 0.465, 0.46], rough: 0.78, tex: 'granite' }), KERB = defineMaterial('lm.ut.kerb', { color: [0.62, 0.61, 0.595], rough: 0.75, tex: 'granite' }), SEAT = defineMaterial('lm.ut.seat', { color: [0.55, 0.545, 0.54], rough: 0.5, tex: 'granite' });
const POST = defineMaterial('lm.ut.post', { color: [0.06, 0.062, 0.065], rough: 0.45, metal: 0.4 }), LAMP = defineMaterial('lm.ut.lamp', { color: [0.85, 0.83, 0.78], rough: 0.35, emissive: [1, 0.86, 0.66], emit: 7, channel: Emit.Night, noSnow: true });
const CONCRETE = defineMaterial('lm.ut.concrete', { color: [0.6, 0.59, 0.57], rough: 0.85, tex: 'concrete' }), ROOF = defineMaterial('lm.ut.canopy', { color: [0.66, 0.67, 0.67], rough: 0.4, metal: 0.3 }), SOFFIT = defineMaterial('lm.ut.soffit', { color: [0.82, 0.8, 0.76], rough: 0.7 }), DARK = defineMaterial('lm.ut.dark', { color: [0.03, 0.032, 0.035], rough: 0.5 });
const GUARD = defineMaterial('lm.ut.guard', { color: [0.42, 0.5, 0.49], rough: 0.08, metal: 0.1 }), CHAIR = defineMaterial('lm.ut.chair', { color: [0.23, 0.3, 0.27], rough: 0.5, metal: 0.2 }), SUNDIAL = defineMaterial('lm.ut.sundial', { color: [0.16, 0.115, 0.08], rough: 0.4, metal: 0.8 }), PLINTH = defineMaterial('lm.ut.plinth', { color: [0.66, 0.62, 0.54], rough: 0.85, tex: 'concrete' });
const GLASS = pane({ size: [1.5, 3.9], joint: [0.012, 0.03], metal: [0.12, 0.13, 0.135], tint: [0.9, 0.95, 0.94], mirror: 0.1, clear: 0.82, tilt: 0.004 });
const local = (r: readonly number[]): number[] => r.map((v, i) => v - (i % 2 ? OZ : OX));

interface Well { t: readonly [number, number]; b: readonly [number, number]; half: number }
const WELLS: Well[] = [...STAIRS.map(([a, b, c, d]): Well => ({ t: [a, b], b: [c, d], half: 1.35 })), { t: [-254.6, 794.2], b: [-250.6, 787], half: 1.2 }];
const OPEN = 1.5;
/** Plan of a well: from the head `s` metres on, `o` to the right. */
const along = ({ t, b }: Well): { long: number; turn: number; at: (s: number, o: number) => [number, number] } => { const x = b[0] - t[0], z = b[1] - t[1], l = Math.hypot(x, z), u = x / l, v = z / l; return { long: l + OPEN, turn: Math.atan2(u, v), at: (s, o) => [t[0] + u * s - v * o, t[1] + v * s + u * o] }; };
const hole = (w: Well, m: number): number[] => { const p = along(w), r = [p.at(-m * 0, -w.half - m), p.at(p.long + m, -w.half - m), p.at(p.long + m, w.half + m), p.at(0, w.half + m)].flat(); return ringArea(r) > 0 ? [r[6]!, r[7]!, r[4]!, r[5]!, r[2]!, r[3]!, r[0]!, r[1]!] : r; };

/** Stairs down between walls of concrete, a granite kerb and glass about the opening. */
function stairs(o: Geo, hi: boolean, w: Well): void {
  const g = new Geo(), p = along(w), H = w.half, run = p.long - OPEN, n = hi ? 25 : 6; g.use(CONCRETE);
  for (let i = 0; i < n; i++) { const y = FLOOR - ((i + 1) / (n + 1)) * (DEEP + FLOOR); g.box(0, (y - 0.3 - 0.3) / 2 + y / 2, ((i + 0.5) * run) / n, 2 * H, 0.6, run / n, i ? 'yxX' : 'yxX'); }
  g.box(0, -DEEP - 0.1, run + OPEN / 2, 2 * H, 0.2, OPEN + 0.02, 'yxXzZ');
  for (const s of [-1, 1]) g.box(s * (H + 0.13), (0.5 - DEEP) / 2, p.long / 2, 0.26, DEEP + 0.5, p.long, 'yY'); g.box(0, (0.5 - DEEP) / 2, p.long + 0.13, 2 * H + 0.52, DEEP + 0.5, 0.26, 'yY');
  g.use(DARK); g.box(0, -DEEP + 1.15, p.long - 0.015, 1.9, 2.3, 0.03, 'yZ'); g.use(KERB); for (const s of [-1, 1]) g.box(s * (H + 0.13), 0.56, p.long / 2 + 0.13, 0.34, 0.12, p.long + 0.34, ''); g.box(0, 0.56, p.long + 0.13, 2 * H - 0.08, 0.12, 0.34, 'xX');
  const q = H + 0.13, e = p.long + 0.13; rail(g, [[-q, 0.62, 0.05], [-q, 0.62, e], [q, 0.62, e], [q, 0.62, 0.05]], 0.55, { metal: POST, glass: GUARD, bars: 0, r: 0.018, every: hi ? 1.5 : 9 });
  if (hi) { g.use(POST); for (const s of [-1, 1]) beam(g, [s * (H - 0.07), 1.02, 0], [s * (H - 0.07), 1 - DEEP, run], 0.04, 0.04, [0, 1, 0]); }
  o.append(g, m4.mul(m4.translate(w.t[0] - OX, 0, w.t[1] - OZ), m4.rotY(p.turn)));
}

function post(g: Geo, hi: boolean, x: number, z: number): void {
  const n = hi ? 10 : 4; g.use(POST); g.lathe(x, z, hi ? [[0.13, 0.05], [0.13, 0.24], [0.062, 0.26], [0.05, 4.1], [0.085, 4.12], [0.085, 4.2]] : [[0.07, 0.05], [0.05, 4.2]], n); g.use(LAMP); g.lathe(x, z, [[0.08, 4.2], [0.08, 4.55]], n); g.use(POST); g.lathe(x, z, hi ? [[0.09, 4.55], [0.09, 4.62], [0, 4.64]] : [[0.09, 4.55], [0, 4.64]], n);
}

/** Roof on slender posts above walls of glass, bowed like a leaf. */
function pavilion(g: Geo, hi: boolean): void {
  const r = local(PAVILION), eave = ringOffset(r, 1.15), T = 4.15; g.use(KERB); g.cap(ringOffset(r, 0.12), G + 0.024, true, [local(hole(WELLS[3]!, 0))]);
  g.use(ROOF); g.extrude(eave, T + 0.06, T + 0.42, { bottom: false, top: true }); g.use(SOFFIT); g.cap(eave, T + 0.06, false); g.use(DARK); sweep(g, r, true, [[0.03, T - 0.1], [0.03, T + 0.055], [-0.05, T + 0.055], [-0.05, T - 0.1], [0.03, T - 0.1]]); sweep(g, r, true, [[0.03, G], [0.03, G + 0.1], [-0.05, G + 0.1], [-0.05, G]]);
  // lift behind grey panels, posts of steel
  const x = -256.6 - OX, z = 791.4 - OZ; g.use(ROOF); g.box(x, 2.2, z, 2.3, 4.0, 2.3, 'yY'); if (hi) { g.use(DARK); g.box(x, 1.3, z - 1.16, 1.1, 2.15, 0.04, 'Z'); }
  g.use(POST); const e = ringOffset(r, 0.55); for (const i of [0, 1, 4, 7, 9, 10, 13]) { const a = e[i * 2]!, b = e[i * 2 + 1]!; g.cylinder([a, 0.05, b], [a, T + 0.06, b], 0.075, 0.075, hi ? 12 : 4, false); }
  { const t: V3 = [r[0]!, 0, r[1]!], u: V3 = [r[2]!, 0, r[3]!], at = (k: number, y: number, d: number): V3 => { const l = Math.hypot(u[0] - t[0], u[2] - t[2]); return [t[0] + (u[0] - t[0]) * k - ((u[2] - t[2]) / l) * d, y, t[2] + (u[2] - t[2]) * k + ((u[0] - t[0]) / l) * d]; }; if (hi) for (const k of [0.42, 0.5, 0.58]) beam(g, at(k, G, 0.02), at(k, 2.55, 0.02), 0.07, 0.07, [1, 0, 0], false); beam(g, at(0.415, 2.55, 0.02), at(0.585, 2.55, 0.02), 0.08, 0.08); }
}
function glass(): Geo { const g = new Geo(), r = local(PAVILION); g.use(GLASS); let u = 0; for (let i = 0; i < r.length; i += 2) { const j = (i + 2) % r.length, l = Math.hypot(r[j]! - r[i]!, r[j + 1]! - r[i + 1]!) / 1.5, a: V3 = [r[i]!, G + 0.1, r[i + 1]!], b: V3 = [r[j]!, G + 0.1, r[j + 1]!]; g.quad(a, b, [b[0], 4.06, b[2]], [a[0], 4.06, a[2]], [[u, 0], [u + l, 0], [u + l, 1], [u, 1]]); u += l; } return g; }

/** Two crescents of bronze on a block of stone: a sundial. */
function sundial(g: Geo, hi: boolean, x: number, z: number): void {
  const c = new Geo(), n = hi ? 22 : 8; c.use(PLINTH); c.box(0, 0.62, 0, 1.55, 0.94, 1.2, 'y'); c.use(KERB); c.box(0, 1.13, 0, 1.66, 0.08, 1.31, ''); c.use(SUNDIAL); c.lathe(0, 0, [[0.52, 1.17], [0.52, 1.22], [0.44, 1.24], [0.2, 1.34], [0.13, 1.44], [0, 1.44]], hi ? 20 : 8); if (hi) c.box(0, 0.68, 0.612, 0.86, 0.5, 0.03, 'z');
  const R = 0.72, cy = 2.12, wide = (t: number): number => 0.27 * Math.cos(t * 1.42) + 0.02, at = (t: number, s: number, r: number): V3 => [Math.sin(t * 1.36) * r, cy - Math.cos(t * 1.36) * r, s * wide(t)];
  for (let i = 0; i < n; i++) { const a = -1 + (2 * i) / n, b = a + 2 / n; for (const [r, f] of [[R, 1], [R - 0.045, -1]] as const) { const q: V3[] = [at(a, -1, r), at(a, 1, r), at(b, 1, r), at(b, -1, r)]; if (f > 0) g.use(SUNDIAL); if (f > 0) c.quad(q[1]!, q[0]!, q[3]!, q[2]!); else c.quad(q[0]!, q[1]!, q[2]!, q[3]!); } for (const s of [-1, 1]) { const q: V3[] = [at(a, s, R - 0.045), at(b, s, R - 0.045), at(b, s, R), at(a, s, R)]; if (s > 0) c.quad(q[3]!, q[2]!, q[1]!, q[0]!); else c.quad(q[0]!, q[1]!, q[2]!, q[3]!); } }
  beam(c, [0, 1.36, 0.36], [0, 2.72, -0.36], 0.05, 0.05); if (hi) c.ellipsoid([0, 2.76, -0.38], [0.04, 0.06, 0.04], 6, 5); g.append(c, m4.mul(m4.translate(x, 0, z), m4.rotY(0.35)));
}

function build(hi: boolean): Geo {
  const g = new Geo(); g.use(SETTS); g.cap(local(PAVING.outer), FLOOR, true, [...PAVING.holes.map(local), ...WELLS.map((w) => local(hole(w, 0)))]); g.cap(local(APRON), FLOOR + 0.005); g.use(M.soil); for (const b of CIRCLE_BEDS) g.cap(b.soil[0]!.flatMap((p) => [p[0] - OX, p[2] - OZ]), b.soil[0]![0]![1]);
  g.use(KERB); const lawn = PAVING.holes.reduce((a, b) => (Math.abs(ringArea([...a])) > Math.abs(ringArea([...b])) ? a : b)); for (const r of [lawn, ...(hi ? CIRCLE_BEDS.map((b) => b.soil[0]!.flatMap((p) => [p[0], p[2]])) : [])]) sweep(g, local(r), true, hi ? [[0.15, 0.1], [0.15, 0.215], [0, 0.215], [0, 0.1]] : [[0.15, 0.1], [0.15, 0.215], [0, 0.215]]);
  for (const s of SEATS) { const p = local(s); g.use(DARK); sweep(g, p, false, [[0.2, 0.1], [0.2, 0.24]]); sweep(g, p, false, [[-0.2, 0.24], [-0.2, 0.1]]); g.use(SEAT); sweep(g, p, false, [[0.2, 0.22], [0.275, 0.22], [0.275, 0.6], [0.255, 0.62], [-0.255, 0.62], [-0.275, 0.6], [-0.275, 0.22], [-0.2, 0.22]], 0, true); }
  for (const [x, z] of POSTS) post(g, hi, x - OX, z - OZ); for (const w of WELLS) stairs(g, hi, w); pavilion(g, hi); sundial(g, hi, -319.7 - OX, 843 - OZ); return clean(g);
}

/** A round table and three chairs. */
function table(hi: boolean): Geo {
  const g = new Geo(), n = hi ? 20 : 8; g.use(CHAIR); g.lathe(0, 0, [[0.24, G + 0.016], [0.24, G + 0.04], [0.03, G + 0.07], [0.03, 0.86], [0.38, 0.87], [0.38, 0.9], [0, 0.9]], n);
  for (let i = 0; i < 3; i++) { const c = new Geo(); c.use(CHAIR); for (const x of [-0.21, 0.21]) { beam(c, [x, G + 0.016, 0.24], [x, 0.62, 0.2], 0.024, 0.024); beam(c, [x, G + 0.016, -0.26], [x * 0.95, 1.02, -0.27], 0.024, 0.024); } if (hi) { for (let k = 0; k < 5; k++) c.box(0, 0.62, 0.18 - k * 0.095, 0.44, 0.016, 0.07, ''); for (let k = 0; k < 3; k++) c.box(0, 0.78 + k * 0.1, -0.27, 0.4, 0.06, 0.014, ''); } else { c.box(0, 0.62, -0.01, 0.44, 0.016, 0.45, ''); c.box(0, 0.88, -0.27, 0.4, 0.26, 0.014, ''); } const a = 0.5 + (i * TAU) / 3 + (i % 2) * 0.3; g.append(c, m4.mul(m4.translate(Math.sin(a) * 0.78, 0, Math.cos(a) * 0.78), m4.rotY(a + Math.PI + 0.25 * (i - 1)))); } return clean(g);
}

const strip = (l: readonly number[], d: number): number[] => { const a = pathOffset([...l], d), b = pathOffset([...l], -d), r = [...a]; for (let i = b.length - 2; i >= 0; i -= 2) r.push(b[i]!, b[i + 1]!); return ringArea(r) > 0 ? (() => { const o: number[] = []; for (let i = r.length - 2; i >= 0; i -= 2) o.push(r[i]!, r[i + 1]!); return o; })() : r; };
export const uoftCircle: LandmarkDef = {
  id: 'uoft-circle', digs: true, name: 'King’s College Circle',
  blurb: 'For a hundred years cars were parked round this lawn. In 2024 they went below it, together with hundreds of wells that store the summer’s heat for the winter, and the circle was given back to walkers.',
  x: OX, z: OZ, yaw: 0, clear: [[...PAVILION]], bare: [...SEATS.map((s) => strip(s, 1.3)), ...WELLS.map((w) => hole(w, 0.8))], view: lookFrom(-304, 790, -304, 620),
  build() {
    const lights: PropLight[] = [...POSTS.map(([x, z]): PropLight => ({ pos: [x - OX, 4.0, z - OZ], color: [1, 0.86, 0.66], intensity: 7, range: 11 })), ...[[-251, 784], [-255.5, 789]].map(([x, z]): PropLight => ({ pos: [x! - OX, 3.8, z! - OZ], color: [1, 0.9, 0.76], intensity: 12, range: 9 }))];
    return { geo: build(true), far: build(false), panes: glass(), lights, pits: WELLS.map((w) => hole(w, 0.02)), solid: [...WELLS.slice(0, 3).map((w) => hole(w, 0.3)), [...PAVILION], ...SEATS.map((s) => strip(s, 0.28))],
      pieces: [{ id: 'uoft-table', lods: [table(true), table(false)], lodDist: [22], maxDist: 110, at: TABLES.map(([x, z], i) => [x - OX, 0, z - OZ, i * 1.9] as const) }], loose: [...POSTS.map(([x, z]) => [x, z, 0.16] as const), ...TABLES.map(([x, z]) => [x, z, 0.95] as const), [-319.7, 843, 0.95]] };
  },
};
