/**
 * What stands before the front door of a house: wooden porches, stone steps with iron rails, a little roof on brackets; and the fences of
 * front gardens. The wall of the house is the plane z = 0 and everything grows from it to -Z; y = 0 is the pavement, x = 0 the middle of the
 * door, or of two doors side by side. Drawn for bays of BAY_W metres; an instance is stretched to the real ones, its heights stay.
 */
import type { V2, V3 } from '../../core/geo.ts';
import { defineMaterial, Emit, M } from '../../core/materials.ts';
import { BAY_W, DECK, LANDING, RISE, STEPS_W, TREAD } from '../../world/homes-types.ts';
import type { Kit, PropSpec } from './kit.ts';

const RISER = RISE / 3, HALF = BAY_W / 2;
/**
 * Painted wood takes the colour of the window frames of its house. All of this is duller than 0.62 on purpose: anything smoother gets a ray of its own for
 * what it mirrors, in every pixel, and porches fill much of a street of houses. With 0.5 they cost a millisecond, with 0.66 nothing.
 */
const WOOD = defineMaterial('home.wood', { color: [0.97, 0.97, 0.96], rough: 0.66, tint: true }), SHADE = defineMaterial('home.wood.shade', { color: [0.62, 0.62, 0.61], rough: 0.7, tint: true });
/** The floor is dry under its roof, on the steps lies snow. */
const GREY = { color: [0.37, 0.365, 0.36] as V3, rough: 0.72, tex: 'wood_planks' as const, texSize: 2 }, DECKING = defineMaterial('home.deck', { ...GREY, noSnow: true }), BOARDS = defineMaterial('home.tread', GREY), VOID = defineMaterial('home.void', { color: [0.03, 0.028, 0.026], rough: 1, noSnow: true }), CEILING = defineMaterial('home.ceiling', { color: [0.76, 0.79, 0.78], rough: 0.7, noSnow: true });
const SHINGLE = defineMaterial('home.shingle', { color: [0.2, 0.19, 0.185], rough: 0.97, tex: 'roof_gravel', texSize: 1.3 }), BRICK = defineMaterial('home.brick', { color: [0.41, 0.245, 0.185], rough: 0.92, tex: 'brick_red' }), CAP = defineMaterial('home.cap', { color: [0.64, 0.62, 0.57], rough: 0.86, tex: 'concrete' });
const STONE = defineMaterial('home.step', { color: [0.95, 0.95, 0.95], rough: 0.86, tex: 'concrete', tint: true }), IRON = defineMaterial('home.iron', { color: [0.03, 0.03, 0.032], rough: 0.66 });
const GLOW = defineMaterial('home.lamp', { color: [0.86, 0.84, 0.78], rough: 0.66, emissive: [1, 0.72, 0.42], emit: 7, channel: Emit.Night, noSnow: true });

/** Heights of a porch above the pavement: under its beam, its ceiling, and the eaves. */
const BEAM = 2.8, LID = 3.06, EAVES = 3.1, LAMP_Z = -0.74;

/** A railing of wood from a to b (x, z) on a floor at the height y: a moulded rail, a lower one, square pickets. */
function railing(k: Kit, a: V2, b: V2, y: number, h = 0.86): void {
  const dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz); if (L < 0.05) return;
  k.move((a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, (q) => {
    q.mat(WOOD).box(0, h, 0, L, 0.05, 0.078, 0, 'xX').box(0, 0.1, 0, L, 0.05, 0.045, 0, 'xX'); if (q.near) q.box(0, h + 0.031, 0, L, 0.012, 0.055, 0, 'xXy');
    const n = Math.max(1, Math.round(L / q.pick(0.104, 0.104, 0.208))), w = q.pick(0.031, 0.031, 0.066); for (let i = 0; i < n; i++) q.box(((i + 0.5) / n - 0.5) * L, (h + 0.1) / 2, 0, w, h - 0.12, 0.031, 0, q.mid ? 'yY' : 'xXyY');
  }, Math.atan2(-dz, dx));
}
/** Square post with a cap, at the head and the foot of stairs. */
function newel(k: Kit, x: number, z: number, y0: number, y1: number): void { k.mat(WOOD).slab(x, y0, y1, z, 0.088, 0.088, 0.005, 'yY'); if (k.mid) k.slab(x, y1, y1 + 0.028, z, 0.125, 0.125, 0.008); if (k.near) k.turn(x, z, [[0.03, y1 + 0.028], [0.024, y1 + 0.04], [0.045, y1 + 0.066], [0.05, y1 + 0.09], [0.036, y1 + 0.12], [0.0, y1 + 0.132]], 12); }
/** Turned porch post: square where the railing meets it and under the beam, round between. */
function turned(k: Kit, x: number, z: number, y0: number, y1: number): void {
  const s = 0.114, a = y0 + 0.93, b = y1 - 0.36; k.mat(WOOD).slab(x, y0, a, z, s, s, 0.007, 'yY').slab(x, b, y1, z, s, s, 0.007, 'yY'); if (!k.mid) { k.slab(x, a, b, z, 0.075, 0.075, 0, 'yY'); return; }
  k.turn(x, z, [[0.0, a - 0.002], [0.055, a], [0.055, a + 0.014], [0.036, a + 0.036], [0.05, a + 0.066], [0.053, a + 0.09], [0.049, a + 0.114], [0.034, a + 0.142], [0.034, a + 0.156], [0.05, a + 0.27], [0.047, (a + b) / 2], [0.034, b - 0.19], [0.034, b - 0.17], [0.05, b - 0.14], [0.053, b - 0.115], [0.036, b - 0.066], [0.055, b - 0.03], [0.055, b], [0, b + 0.002]], 14);
}
/** A brick pier with a stone on top, and a square column that grows slimmer upwards. */
function pier(k: Kit, x: number, z: number, y1: number): void {
  const t = RISE + 0.78; k.mat(BRICK).slab(x, 0, t, z, 0.36, 0.36, 0, 'yY').mat(CAP).slab(x, t, t + 0.075, z, 0.44, 0.44, 0.014); k.mat(WOOD);
  if (!k.mid) { k.slab(x, t + 0.075, y1, z, 0.19, 0.19, 0, 'yY'); return; }
  k.slab(x, t + 0.075, t + 0.15, z, 0.275, 0.275, 0.01).move(x, 0, z, (q) => q.prism('y', q.rr(0.232, 0.232, 0), t + 0.15, y1 - 0.11, { scale: 0.76, caps: false })).slab(x, y1 - 0.11, y1 - 0.07, z, 0.215, 0.215, 0.008).slab(x, y1 - 0.07, y1, z, 0.27, 0.27, 0.01);
}
/** The curved wooden bracket between a post and what it carries. `s` = which way it reaches, along x or along z. */
function bracket(k: Kit, x: number, y: number, z: number, s: number, along: 'x' | 'z', r = 0.3): void {
  if (!k.mid) return; const p: V2[] = [[0, 0], [s * r, 0], [s * r, -0.034]], n = k.pick(8, 4, 2); for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; p.push([s * (r - (r - 0.034) * Math.sin(a)), -r + (r - 0.034) * Math.cos(a)]); } p.push([0, -r]); k.mat(WOOD);
  if (along === 'x') k.move(x, y, z, (q) => q.prism('z', p, -0.019, 0.019, { crease: 30 })); else k.move(x, y, z, (q) => q.prism('x', p, -0.019, 0.019, { crease: 30 }));
  if (k.near) k.ball(along === 'x' ? [x + s * r, y - 0.05, z] : [x, y - 0.05, z + s * r], 0.021, 8, 6);
}
/** A plane of shingles. `on(u, t, lift)` gives the point u metres along the eaves, from right to left as one looks at it, and t (0 eaves … 1 ridge) up the slope. */
function shingles(k: Kit, w: number, len: number, on: (u: number, t: number, lift: number) => V3): void {
  const n = k.pick(Math.max(2, Math.round(len / 0.145)), Math.max(1, Math.round(len / 0.29)), 1), h = k.pick(0.015, 0.02, 0.006);
  for (let i = 0; i < n; i++) {
    const a = i / n, b = (i + 1) / n, o = i * 0.37, l = len / n; k.mat(SHINGLE).g.quad(on(0, a, h), on(w, a, h), on(w, b, 0.004), on(0, b, 0.004), [[o, 0], [o + w, 0], [o + w, l], [o, l]]); if (!k.mid) continue; k.g.quad(on(0, a, 0), on(w, a, 0), on(w, a, h), on(0, a, h));
    if (i === 0) for (const [u, v] of [[0, 1], [w, 0]] as const) { const p = v ? [on(u, 1, -0.03), on(u, 0, -0.03), on(u, 0, h), on(u, 1, 0.004)] : [on(u, 0, -0.03), on(u, 1, -0.03), on(u, 1, 0.004), on(u, 0, h)]; k.g.quad(p[0]!, p[1]!, p[2]!, p[3]!); }
    if (k.near) { k.mat(VOID); for (let u = 0.09 + (i % 2) * 0.15; u < w - 0.02; u += 0.3) k.g.quad(on(u, a, h + 0.0015), on(u + 0.007, a, h + 0.0015), on(u + 0.007, b, 0.0055), on(u, b, 0.0055)); }
  }
}
/** Beam round the three open sides, the ceiling behind it, and the gutter's down pipe. */
function crown(k: Kit, hw: number): void {
  const z = -DECK + 0.07; k.mat(WOOD).box(0, (BEAM + LID) / 2, z, hw * 2, LID - BEAM, 0.12, 0.008, 'Y'); for (const s of [-1, 1]) k.box(s * (hw - 0.07), (BEAM + LID) / 2, z / 2, 0.12, LID - BEAM, -z, 0, 'YZ');
  if (k.near) { k.box(0, BEAM + 0.05, z, hw * 2 + 0.03, 0.022, 0.15, 0.004); for (const s of [-1, 1]) k.box(s * (hw - 0.07), BEAM + 0.05, z / 2, 0.15, 0.022, -z, 0.004); }
  k.mat(CEILING).g.quad([-hw, LID - 0.012, -DECK], [hw, LID - 0.012, -DECK], [hw, LID - 0.012, 0], [-hw, LID - 0.012, 0]);
  if (k.mid) k.mat(IRON).turn(0, LAMP_Z, [[0, LID - 0.046], [0.078, LID - 0.046], [0.083, LID - 0.012]], 16).mat(GLOW).turn(0, LAMP_Z, [[0, LID - 0.135], [0.045, LID - 0.127], [0.07, LID - 0.098], [0.074, LID - 0.046]], 16); else k.mat(GLOW).box(0, LID - 0.075, LAMP_Z, 0.12, 0.1, 0.12, 0, 'Y');
}
/** The gutter's down pipe: back to the corner post and down its outer side. */
function pipe(k: Kit, x: number, z: number, top: number): void { if (!k.mid) return; const zp = -DECK + 0.07; k.mat(WOOD).box(x, top - 0.05, (z + zp) / 2, 0.045, 0.06, zp - z + 0.06, 0).box(x, top / 2, zp, 0.045, top - 0.14, 0.062, 0.006, 'yY').box(x + Math.sign(x) * 0.04, 0.1, zp, 0.13, 0.05, 0.062, 0.006); }

/** A roof that leans against the wall. */
function leanTo(k: Kit, hw: number): void {
  const w = hw + 0.13, zf = -DECK - 0.2, yw = 3.62, yf = EAVES + 0.06, len = Math.hypot(zf, yw - yf), ny = -zf / len, nz = -(yw - yf) / len;
  k.mat(WOOD).prism('x', [[0, EAVES - 0.03], [0, yw - 0.024], [zf, yf - 0.024], [zf, EAVES - 0.03]], -w, w); shingles(k, w * 2 + 0.04, len, (u, t, l) => [w + 0.02 - u, yf + (yw - yf) * t + ny * l, zf - 0.02 * (1 - t) + (0 - zf) * t + nz * l]); if (!k.mid) return;
  k.mat(WOOD).box(0, EAVES + 0.0, zf - 0.012, w * 2 + 0.02, 0.12, 0.024, 0.004).prism('x', [[zf - 0.024, EAVES + 0.055], [zf - 0.03, EAVES - 0.03], [zf - 0.1, EAVES - 0.035], [zf - 0.125, EAVES + 0.01], [zf - 0.13, EAVES + 0.055]], -w, w, { crease: 20 }); if (k.near) k.mat(VOID).box(0, EAVES + 0.0565, zf - 0.077, w * 2 - 0.02, 0.002, 0.088, 0, 'xXyzZ');
  pipe(k, hw + 0.018, zf - 0.075, EAVES); k.mat(M.galvanised).box(0, yw + 0.03, -0.012, w * 2, 0.09, 0.012, 0);
}
/** A gable towards the street, with scales of wood in its field. */
function gable(k: Kit, hw: number, rise: number): void {
  const w = hw + 0.17, zf = -DECK - 0.2, zt = -DECK + 0.04, y = EAVES, len = Math.hypot(w, rise), nx = rise / len, ny = w / len, deep = -zf + 0.02;
  k.mat(k.near ? SHADE : WOOD).prism('z', [[-w, y - 0.05], [w, y - 0.05], [w, y - 0.026], [0, y + rise - 0.026], [-w, y - 0.026]], zt, 0); k.mat(WOOD);
  for (const s of [-1, 1]) {
    k.prism('z', [[s * w, y - 0.07], [s * w, y - 0.026], [0, y + rise - 0.026], [0, y + rise - 0.075]], zf, zt); if (k.mid) k.prism('z', [[s * (w + 0.012), y - 0.12], [s * (w + 0.012), y + 0.02], [0, y + rise + 0.022], [0, y + rise - 0.13]], zf - 0.024, zf, { bevel: 0.004 });
    shingles(k, deep, len, (u, t, l) => [s * ((w + 0.025) * (1 - t) + nx * l), y + rise * t - 0.02 * (1 - t) * (rise / w) + ny * l, s > 0 ? -u : zf - 0.02 + u]);
    if (k.mid) { k.mat(WOOD).box(s * (w + 0.06), y - 0.045, zf / 2, 0.095, 0.09, -zf - 0.02, 0.01); } k.mat(WOOD);
  }
  if (k.mid) k.box(0, y + rise - 0.03, zf - 0.03, 0.055, 0.36, 0.03, 0.004); if (!k.near) return; k.turn(0, zf - 0.03, [[0, y + rise - 0.29], [0.03, y + rise - 0.27], [0.034, y + rise - 0.25], [0.018, y + rise - 0.22], [0.026, y + rise - 0.2]], 8);
  const step = 0.105, half = 0.062; for (let r = 0; ; r++) { const y0 = y + 0.05 + r * step, room = w * (1 - (y0 - y + 0.05) / rise) - 0.1; if (room < half) break; for (let x = r % 2 ? half : 0; x < room; x += half * 2) for (const s of x ? [-1, 1] : [1]) { const c: V2[] = [[half - 0.004, step + 0.012]]; c.push([-half + 0.004, step + 0.012]); for (let i = 0; i <= 5; i++) { const a = Math.PI + (i / 5) * Math.PI; c.push([Math.cos(a) * (half - 0.004), half * 0.75 + Math.sin(a) * half * 0.75]); } k.mat(WOOD).move(s * x, y0 - 0.02, zt - 0.017, (q) => q.at([1, 0, 0, 0, 0, 1, 0.1, 0, 0, -0.1, 1, 0, 0, 0, 0, 1], (f) => f.front(0, 0, 0, (d) => d.poly(c)))); } }
}

/** Two treads before the edge of a floor; the third riser is that edge itself. */
function woodSteps(k: Kit, x: number, z: number): void {
  const w = STEPS_W; for (let i = 0; i < 2; i++) { const y = RISER * (2 - i), z0 = z - TREAD * i; k.mat(BOARDS); if (k.near) for (const o of [0.25, 0.75]) k.plank(x, y - 0.016, z0 - (TREAD + 0.02) * o, w, 0.032, TREAD / 2 + 0.005, i + o, 0.004); else k.box(x, y - 0.016, z0 - TREAD / 2 - 0.01, w, 0.032, TREAD + 0.02, 0, 'Z'); k.mat(WOOD).box(x, y / 2 - 0.016, z0 - TREAD + 0.012, w - 0.03, y - 0.032, 0.02, 0, 'yYZ'); }
  for (const s of [-1, 1]) k.mat(WOOD).prism('x', [[z, 0], [z, RISER * 2 - 0.032], [z - TREAD, RISER * 2 - 0.032], [z - TREAD, RISER - 0.032], [z - TREAD * 2, RISER - 0.032], [z - TREAD * 2, 0]], x + s * (w / 2 - 0.035), x + s * (w / 2 - 0.005));
}
function stoneSteps(k: Kit, x: number, z: number, w: number, mat: number): void { for (let i = 0; i < 2; i++) { const y = RISER * (2 - i), z0 = z - TREAD * i; k.mat(mat).slab(x, 0, y - 0.055, z0 - TREAD / 2, w - 0.04, TREAD, 0, 'yYZ').slab(x, y - 0.055, y - 0.003, z0 - TREAD / 2 - 0.012, w, TREAD + 0.024, 0.013); } }

/** `hw` = half its width; steps lead up to each of `doors`; one post at each end of a bay. */
interface Porch { hw: number; doors: number[]; brick?: boolean; gable?: boolean }
function porch(k: Kit, { hw, doors, brick = false, gable: peak = false }: Porch): void {
  const wide = hw > HALF * 1.5, D = DECK, zp = -D + 0.07, px = hw - (brick ? 0.18 : 0.07), posts = wide ? [-px, 0, px] : [-px, px], sw = STEPS_W / 2, thick = brick ? 0.18 : 0.057;
  // the floor: boards that run away from the house, with the dark below
  if (k.near) { const n = Math.round((hw * 2) / 0.1), w = (hw * 2) / n; for (let i = 0; i < n; i++) k.mat(DECKING).plank(-hw + (i + 0.5) * w, RISE - 0.017, -D / 2 - 0.016, w - 0.005, 0.03, D + 0.032, i, 0); } else k.mat(DECKING).box(0, RISE - 0.017, -D / 2 - 0.016, hw * 2, 0.03, D + 0.032, 0, 'yZ');
  k.mat(VOID); if (!brick) k.slab(0, 0.02, RISE - 0.033, -D / 2, hw * 2 - 0.03, D - 0.06, 0, k.near ? 'yZ' : 'yYZ'); else if (k.near) k.box(0, RISE - 0.035, -D / 2, hw * 2 - 0.1, 0.002, D - 0.08, 0, 'xXyzZ');
  if (brick) { k.mat(BRICK).slab(0, 0, RISE - 0.09, -D + 0.05, hw * 2 - 0.06, 0.1, 0, 'yY').mat(CAP).slab(0, RISE - 0.09, RISE - 0.03, -D + 0.05, hw * 2, 0.14, 0.01, 'yY'); for (const s of [-1, 1]) k.mat(BRICK).slab(s * (hw - 0.08), 0, RISE - 0.09, -D / 2, 0.1, D, 0, 'yYzZ').mat(CAP).slab(s * (hw - 0.07), RISE - 0.09, RISE - 0.03, -D / 2, 0.14, D, 0, 'yYZ'); }
  else {
    k.mat(WOOD).box(0, RISE - 0.1, -D + 0.006, hw * 2, 0.135, 0.024, 0, 'Y'); for (const s of [-1, 1]) k.box(s * (hw - 0.012), RISE - 0.1, -D / 2, 0.024, 0.135, D, 0, 'YzZ');
    const gap = k.pick(0.078, 0.078, 0), sl = 0.044; if (gap) { for (let x = -hw + 0.04; x < hw; x += gap) if (!doors.some((d) => Math.abs(x - d) < sw - 0.05)) k.box(x, 0.19, -D + 0.02, sl, 0.36, 0.014, 0, 'yYZ'); for (const s of [-1, 1]) for (let z = -0.06; z > -D + 0.04; z -= gap) k.box(s * (hw - 0.02), 0.19, z, 0.014, 0.36, sl, 0, `yY${s > 0 ? 'x' : 'X'}`); }
  }
  for (const x of posts) if (brick) pier(k, x, -D + 0.18, BEAM); else turned(k, x, zp, RISE, BEAM); crown(k, hw); if (peak) gable(k, hw, wide ? 0.76 : 0.72); else leanTo(k, hw);
  for (const x of doors.length > 1 ? [-1, 0, 1] : [-1, 1]) { const at = x * (hw - (brick ? 0.1 : 0.07)); railing(k, [at, -0.05], [at, brick ? -D + 0.36 : zp + 0.056], RISE); if (x) k.mat(WOOD).slab(x * (hw - 0.07), RISE, BEAM, -0.022, 0.1, 0.044, 0, 'yYZ'); }
  // front railings: closed before a window, open where steps lead up
  for (let i = 1; i < posts.length; i++) {
    const a = posts[i - 1]! + thick, b = posts[i]! - thick, d = doors.find((q) => q > a && q < b); if (d === undefined) { railing(k, [a, zp], [b, zp], RISE); continue; } const e = brick ? 0.094 : 0.079, end = (x: number): void => { if (brick) newel(k, x, zp, RISE - 0.004, RISE + 0.95); };
    if (d - sw - e - a > 0.13) { railing(k, [a, zp], [d - sw - e, zp], RISE); end(d - sw - 0.05); } if (b - d - sw - e > 0.13) { railing(k, [d + sw + e, zp], [b, zp], RISE); end(d + sw + 0.05); }
  }
  for (const d of doors) {
    if (brick) { stoneSteps(k, d, -D, STEPS_W, CAP); continue; } woodSteps(k, d, -D);
    for (const s of [-1, 1]) {
      const x = d + s * (sw + 0.035), zb = -D - TREAD * 2 + 0.07, yb = RISER + 0.74; newel(k, x, zp, RISE - 0.1, RISE + 0.95); newel(k, x, zb, 0, yb + 0.1); if (!k.mid) { k.mat(WOOD).prism('x', [[zp, RISE + 0.83], [zp, RISE + 0.88], [zb, yb + 0.05], [zb, yb]], x - 0.03, x + 0.03); continue; }
      k.mat(WOOD).prism('x', [[zp - 0.044, RISE + 0.79], [zp - 0.044, RISE + 0.845], [zb + 0.044, yb + 0.055], [zb + 0.044, yb]], x - 0.036, x + 0.036); const m = k.pick(5, 5, 2); for (let i = 1; i <= m; i++) { const t = i / (m + 1), z = zp + (zb - zp) * t, y1 = RISE + 0.8 + (yb - RISE - 0.8) * t, y0 = z > -D ? RISE : z > -D - TREAD ? RISER * 2 : RISER; k.box(x, (y0 + y1) / 2 - 0.01, z, 0.031, y1 - y0, 0.031, 0, 'yY'); }
    }
  }
  if (!k.mid || brick) return;
  // fretwork under the beam
  const r = peak ? 0.32 : 0.2; posts.forEach((x, i) => { if (i) bracket(k, x - thick, BEAM, zp, -1, 'x', r); if (i < posts.length - 1) bracket(k, x + thick, BEAM, zp, 1, 'x', r); }); for (const s of [-1, 1]) bracket(k, s * (hw - 0.07), BEAM, zp + thick, 1, 'z', 0.24); if (peak) return;
  for (let i = 1; i < posts.length; i++) { const a = posts[i - 1]! + 0.06, b = posts[i]! - 0.06, n = Math.round((b - a) / 0.088); k.mat(WOOD).box((a + b) / 2, BEAM - 0.2, zp, b - a, 0.032, 0.036, 0, 'xX'); for (let j = 0; j < n; j++) { const x = a + ((j + 0.5) / n) * (b - a); if (k.near) k.turn(x, zp, [[0.008, BEAM - 0.186], [0.018, BEAM - 0.115], [0.018, BEAM - 0.085], [0.008, BEAM - 0.01]], 4); else k.box(x, BEAM - 0.095, zp, 0.026, 0.19, 0.02, 0, 'xXyY'); } }
}

/** Iron rail beside stone steps at x: along the landing, down the flight, and rolled up at its end. */
function ironRail(k: Kit, x: number): void {
  const D = LANDING, z0 = -0.05, z1 = -D + 0.08, z2 = -D - TREAD * 2 + 0.11, drop = RISER * (2 - 0.11 / TREAD), nose = (z: number): number => (z >= z1 ? RISE : RISE - (drop * (z1 - z)) / (z1 - z2)), h = 0.88, path: V3[] = [[x, RISE + h, z0], [x, RISE + h, z1], [x, nose(z2) + h, z2]]; k.mat(IRON);
  if (!k.mid) { k.tube(path, 0.016, 3).slab(x, RISER, nose(z2) + h, z2, 0.03, 0.03, 0, 'yY').slab(x, RISE, RISE + h, z1, 0.03, 0.03, 0, 'yY'); for (let z = z0 - 0.108; z > z2; z -= 0.216) k.slab(x, z > z1 ? RISE + 0.08 : nose(z) + 0.05, nose(z) + h, z, 0.026, 0.026, 0, 'yYzZ'); return; }
  k.prism('x', [[z0 + 0.05, RISE + h - 0.006], [z0 + 0.05, RISE + h + 0.008], [z1, RISE + h + 0.008], [z2, nose(z2) + h + 0.008], [z2, nose(z2) + h - 0.006], [z1, RISE + h - 0.006]], x - 0.021, x + 0.021);
  k.tube(k.path(12, (t): V3 => { const a = -0.55 + t * 4.6, r = 0.062 * (1 - 0.72 * t); return [x, nose(z2) + h - 0.06 + Math.cos(a) * r, z2 - 0.028 - Math.sin(a) * r]; }), 0.0095, 6, true);
  for (const [z, y] of [[z0 + 0.02, RISE], [z1, RISE], [z2, RISER]] as const) { k.slab(x, y, nose(z) + h, z, 0.023, 0.023, 0, 'yY'); if (k.near) k.slab(x, y, y + 0.012, z, 0.07, 0.07, 0.003); }
  k.box(x, RISE + 0.085, (z0 + z1) / 2, 0.02, 0.012, z0 - z1, 0, 'zZ').prism('x', [[z1, RISE + 0.079], [z1, RISE + 0.091], [z2, nose(z2) + 0.091], [z2, nose(z2) + 0.079]], x - 0.01, x + 0.01);
  const gap = 0.108, w = k.pick(0.0125, 0.0135, 0); let i = 0; for (let z = z0 - gap * 0.75; z > z2 + 0.03; z -= gap, i++) { if (Math.abs(z - z1) < 0.03) continue; const y0 = nose(z) + 0.085, y1 = nose(z) + h - 0.004; k.slab(x, y0, y1, z, w, w, 0, 'yY'); if (k.near && i % 2) { const y = y0 + (y1 - y0) * 0.62; k.turn(x, z, [[0.006, y - 0.034], [0.019, y - 0.008], [0.019, y + 0.008], [0.006, y + 0.034]], 5); } }
}
function stoop(k: Kit, pair: boolean): void {
  const hw = pair ? HALF + 0.7 : 0.7, D = LANDING; k.mat(STONE).slab(0, 0, RISE - 0.062, -D / 2, hw * 2 - 0.05, D - 0.03, 0, 'yYZ').slab(0, RISE - 0.062, RISE - 0.004, -D / 2 - 0.006, hw * 2, D + 0.012, 0.014); stoneSteps(k, 0, -D, hw * 2 - 0.02, STONE);
  for (const s of pair ? [-1, 0, 1] : [-1, 1]) ironRail(k, s * (hw - 0.055));
}

/** A small gabled roof on two brackets; y = 0 is the top of the door. */
function hood(k: Kit): void {
  const w = 0.92, d = 0.82, y = 0.2, rise = 0.44, len = Math.hypot(w, rise), nx = rise / len, ny = w / len; k.mat(WOOD);
  for (const s of [-1, 1]) {
    const x = s * 0.7; k.box(x, y - 0.05, -d / 2 + 0.04, 0.075, 0.09, d - 0.08, 0.006).box(x, y - 0.36, -0.03, 0.075, 0.62, 0.06, 0.006); const p: V2[] = [], n = k.pick(9, 4, 1); for (let i = 0; i <= n; i++) { const a = (i / n) * Math.PI / 2; p.push([-0.06 - 0.52 * Math.sin(a), y - 0.62 + 0.52 * (1 - Math.cos(a))]); } k.bar('x', p, 0.062, x - 0.026, x + 0.026, { crease: 30 });
    k.prism('z', [[s * w, y - 0.04], [s * w, y - 0.004], [0, y + rise - 0.004], [0, y + rise - 0.045]], -d, 0); if (k.mid) k.prism('z', [[s * (w + 0.01), y - 0.09], [s * (w + 0.01), y + 0.035], [0, y + rise + 0.038], [0, y + rise - 0.1]], -d - 0.022, -d, { bevel: 0.004 });
    shingles(k, d + 0.02, len, (u, t, l) => [s * ((w + 0.02) * (1 - t) + nx * l), y + 0.022 + rise * t + ny * l, s > 0 ? -u : -d - 0.02 + u]); k.mat(WOOD);
  }
  k.box(0, y - 0.045, -d + 0.09, 1.48, 0.1, 0.07, 0.006).mat(SHADE).prism('z', [[-w + 0.06, y + 0.002], [w - 0.06, y + 0.002], [0, y + rise - 0.03]], -d + 0.07, -d + 0.09); if (!k.mid) return;
  k.mat(WOOD); const n = k.pick(9, 5, 1); for (let i = 1; i < n; i++) { const a = (i / n) * Math.PI, r = 0.34 * Math.min(1, 0.62 + 0.3 * Math.abs(Math.cos(a))); k.front(0, y + 0.012, -d + 0.066, (q) => q.poly([[Math.cos(a - 0.05) * 0.09, Math.sin(a - 0.05) * 0.09 * 0.8], [Math.cos(a - 0.06) * r * 1.5, Math.sin(a - 0.06) * r * 0.8], [Math.cos(a + 0.06) * r * 1.5, Math.sin(a + 0.06) * r * 0.8], [Math.cos(a + 0.05) * 0.09, Math.sin(a + 0.05) * 0.09 * 0.8]])); } k.front(0, y + 0.012, -d + 0.062, (q) => q.dot(0, 0.02, 0.085, 0, 16));
}

/** 1.2 m of iron fence with spears. */
function ironFence(k: Kit): void {
  const L = 1.2; k.mat(IRON); for (const y of [0.14, 0.7]) k.box(0, y, 0, L, k.pick(0.012, 0.018, 0.03), k.pick(0.03, 0.03, 0.02), 0, 'xX'); for (const s of [-1, 1]) { k.slab((s * L) / 2, 0, 0.88, 0, 0.036, 0.036, 0, 'yY'); if (k.near) k.turn((s * L) / 2, 0, [[0.018, 0.88], [0.027, 0.888], [0.012, 0.9], [0.03, 0.93], [0.024, 0.955], [0, 0.968]], 8); else if (k.mid) k.slab((s * L) / 2, 0.88, 0.94, 0, 0.05, 0.05, 0); }
  const n = k.pick(10, 10, 5); for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * L, w = k.pick(0.0125, 0.0135, 0.026); k.slab(x, 0.05, k.near ? 0.79 : 0.85, 0, w, w, 0, k.mid ? 'yY' : 'xXyY'); if (k.near) k.at([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0.5, 0, x, 0.79, 0, 1], (q) => q.turn(0, 0, [[0.006, -0.012], [0.02, 0.012], [0.017, 0.03], [0, 0.085]], 4)); }
}
/** 1.2 m of painted pickets on two rails. */
function picketFence(k: Kit): void {
  const L = 1.2; k.mat(WOOD); for (const y of [0.24, 0.66]) k.box(0, y, 0.021, L, 0.07, 0.032, 0, 'xX'); for (const s of [-1, 1]) { k.slab((s * L) / 2, 0, 0.9, 0.03, 0.09, 0.09, 0.004, 'yY'); if (k.mid) k.move((s * L) / 2, 0.9, 0.03, (q) => q.slab(0, 0, 0.018, 0, 0.12, 0.12, 0.004).prism('y', q.rr(0.1, 0.1, 0), 0.018, 0.06, { scale: 0.02 })); }
  const n = k.pick(10, 10, 5), w = k.pick(0.07, 0.07, 0.14), t = 0.017; for (let i = 0; i < n; i++) { const x = ((i + 0.5) / n - 0.5) * (L - 0.09); if (k.mid) k.prism('z', [[x - w / 2, 0.05], [x + w / 2, 0.05], [x + w / 2, 0.76], [x, 0.76 + w * 0.7], [x - w / 2, 0.76]], -t, 0.004); else k.box(x, 0.42, -0.006, w, 0.74, t, 0, 'yY'); }
}

/** The lamp under the ceiling of a porch; an instance with a seed under 0.012 has it switched off. */
const PORCH = { lodDist: [20, 70], maxDist: 290, solid: 0, lights: [{ pos: [0, LID - 0.16, LAMP_Z] as V3, color: [1, 0.74, 0.46] as V3, intensity: 2.6, range: 6.5, dir: [0, -1, 0] as V3, cone: 1.5 }] };
const of = (o: Porch): PropSpec => ({ ...PORCH, build: (k) => porch(k, o) }), W2 = HALF * 2;
/** Before one door; before two side by side; along door and window, with the door on the left (-X) or on the right. */
export const porch_gable = of({ hw: HALF, doors: [0], gable: true }), porch_gable2 = of({ hw: W2, doors: [-HALF, HALF], gable: true }), porch_lean2 = of({ hw: W2, doors: [-HALF, HALF] }), porch_brick2 = of({ hw: W2, doors: [-HALF, HALF], brick: true, gable: true });
export const veranda_l = of({ hw: W2, doors: [-HALF] }), veranda_r = of({ hw: W2, doors: [HALF] }), veranda_brick_l = of({ hw: W2, doors: [-HALF], brick: true }), veranda_brick_r = of({ hw: W2, doors: [HALF], brick: true });
export const stoop_iron: PropSpec = { lodDist: [17, 58], maxDist: 190, solid: 0, build: (k) => stoop(k, false) }, stoop_iron2: PropSpec = { lodDist: [17, 58], maxDist: 190, solid: 0, build: (k) => stoop(k, true) };
export const door_hood: PropSpec = { lodDist: [20, 64], maxDist: 240, solid: 0, build: hood };
export const fence_iron: PropSpec = { lodDist: [13, 44], maxDist: 115, solid: 0, build: ironFence }, fence_picket: PropSpec = { lodDist: [14, 48], maxDist: 140, solid: 0, build: picketFence };
