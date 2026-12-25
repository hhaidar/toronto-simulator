/** Parts of the people of "The Audience": heads, hands, arms, cloth and hair, thick and rounded like the originals. Metres; x to the viewer's right, y up, z towards the viewer. */
import { add, aim, ball, cross, curve, cut, dot, draw, egg, fold, join, limb, mix, noise, onto, out, place, puff, ring, rod, rope, shape, sub, tile, turn, unit, type Axes, type Clay, type Line, type P3 } from './clay.ts';

const { sin, cos, atan2, PI, max, min, abs, hypot, sqrt } = Math;
const step = (a: number, b: number, x: number): number => { const t = max(0, min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

export interface Hand {
  /** Middle of the wrist. */ at: P3; /** Way of the outstretched fingers. */ dir: P3; /** Way the palm looks. */ palm: P3;
  /** 1 = right hand, -1 = left. */ side: 1 | -1; /** From the wrist to the tip of the middle finger, stretched. */ s: number;
  /** Thickness of the fingers, 1 = like ours. */ fat?: number;
  /** Index, middle, ring, little: how far the three joints are bent (radians). */ curl?: readonly (readonly [number, number, number])[];
  /** Fan of the fingers, away from the middle finger, towards the thumb positive. */ fan?: readonly number[];
  /** Joints of the thumb in units of the hand: x towards the thumb's side, y towards the fingers, z out of the palm. */ thumb?: readonly P3[];
  /** Nails drawn on these fingers (4 = thumb). */ nails?: readonly number[];
}
export const FIST: readonly (readonly [number, number, number])[] = [[1.5, 1.7, 1], [1.5, 1.7, 1], [1.5, 1.7, 1], [1.5, 1.7, 1]];
export const OPEN: readonly (readonly [number, number, number])[] = [[0.12, 0.12, 0.1], [0.08, 0.12, 0.1], [0.12, 0.12, 0.1], [0.15, 0.15, 0.1]];
const LEN = [0.42, 0.47, 0.43, 0.34], KX = [0.165, 0.055, -0.057, -0.16], KY = [0.5, 0.53, 0.51, 0.455];

export function hand(o: Hand): Clay {
  const { side, s } = o, f = o.fat ?? 1.45, y = unit(o.dir), z = unit(sub(o.palm, [y[0] * dot(o.palm, y), y[1] * dot(o.palm, y), y[2] * dot(o.palm, y)])), x = cross(y, z), a: Axes = { x: [x[0] * side, x[1] * side, x[2] * side], y, z };
  const curl = o.curl ?? OPEN, fan = o.fan ?? [0.12, 0.02, -0.08, -0.2], r = 0.056 * f, w = 0.72 + 0.28 * f, nails: Clay[] = [], fingers = KX.map((kx, i) => {
    const k: P3 = [kx * w, KY[i]!, -0.01], sp = fan[i]!, d0: P3 = [sin(sp), cos(sp), 0], L = LEN[i]!, rr = r * (i === 3 ? 0.84 : i === 1 ? 1.03 : 1); let p = k, A = 0; const parts: Clay[] = [];
    [0.47, 0.3, 0.23].forEach((q, j) => { A += curl[i]![j]!; const d: P3 = [d0[0] * cos(A), d0[1] * cos(A), sin(A)], e = add(p, d, L * q); parts.push(limb(p, e, rr * (1 - 0.07 * j), rr * (0.95 - 0.09 * j)));
      if (j === 2 && o.nails?.includes(i)) { const up: P3 = [d0[0] * sin(A), d0[1] * sin(A), -cos(A)]; nails.push(egg(add(mix(p, e, 0.75), up, rr * 0.8), [rr * 0.62, rr * 0.8, rr * 0.18], aim(d, up))); } p = e; }); return join(r * 0.35, parts);
  });
  const t = o.thumb ?? [[0.12, 0.1, 0.03], [0.26, 0.25, 0.08], [0.33, 0.4, 0.11], [0.35, 0.52, 0.12]], tr = r * 1.12, thumb = join(r * 0.5, limb(t[0]!, t[1]!, tr * 1.35, tr * 1.1), limb(t[1]!, t[2]!, tr * 1.08, tr), limb(t[2]!, t[3]!, tr, tr * 0.88));
  const thick = 0.075 * (0.4 + 0.6 * f), palm = join(0.09, KX.map((kx, i) => limb([kx * 0.55 * w, 0.03, 0], [kx * w, KY[i]! - 0.02, 0], thick * 0.95, thick)), limb([0.05, 0.08, 0.02], [0.14 * w, 0.3, 0.03], thick), limb([-0.1 * w, 0.1, 0.03], [-0.13 * w, 0.3, 0.03], thick * 0.9));
  const all = join(0.05, palm, join(r * 0.22, fingers), thumb); return place(nails.length ? join(0.004, all, nails) : all, o.at, a, s);
}

export interface Sleeve { /** folds along the arm */ n?: number; /** how often a fold winds around it */ wind?: number; /** how thick they are */ amp?: number; seed?: number; /** 0..1: only this end of the arm is wrinkled more, 0 = evenly */ to?: number }
/** Arm in cloth: puffs that wind around it, never quite regular. */
export function sleeve(a: P3, b: P3, ra: number, rb: number, o: Sleeve = {}): Clay {
  const n = o.n ?? 5, wind = o.wind ?? 1, amp = o.amp ?? 0.07, sd = o.seed ?? 1, u = unit(sub(b, a)), L = hypot(...sub(b, a)), m = aim(u, abs(u[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1]);
  return fold(limb(a, b, ra, rb), amp, (x, y, z) => { const d: P3 = [x - a[0], y - a[1], z - a[2]], t = dot(d, u) / L, th = atan2(dot(d, m.x), dot(d, m.z)) / (2 * PI), j = noise(x * 1.7, y * 1.7, z * 1.7, sd), e = 0.55 + 0.45 * noise(x * 1.1 + 5, y * 1.1, z * 1.1, sd + 7); return amp * (puff(t * n + th * wind + j * 0.45) - 0.55) * (0.5 + 0.5 * e) * (o.to ? 0.35 + 0.65 * step(0, 1, o.to > 0 ? t : 1 - t) : 1); });
}
/** Cloth drawn along `v`: folds run across it, freq of them in a metre, warped and of uneven depth. */
export function cloth(a: Clay, amp: number, v: P3, freq: number, seed = 1, where: (x: number, y: number, z: number) => number = () => 1): Clay {
  return fold(a, amp, (x, y, z) => { const j = noise(x * 0.9, y * 0.9, z * 0.9, seed), e = 0.5 + 0.5 * noise(x * 0.7 + 3, y * 0.7, z * 0.7, seed + 3); return amp * (puff((x * v[0] + y * v[1] + z * v[2]) * freq + j * 0.9) - 0.6) * e * where(x, y, z); });
}
/** Hair combed away from an axis through c: n strands around it. */
export function strands(a: Clay, amp: number, c: P3, axis: P3, n: number, seed = 1, wave = 0.5): Clay {
  const m = aim(axis, abs(unit(axis)[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1]); return fold(a, amp, (x, y, z) => { const d: P3 = [x - c[0], y - c[1], z - c[2]], th = atan2(dot(d, m.x), dot(d, m.z)) / (2 * PI); return amp * (puff(th * n + wave * noise(x * 1.6, y * 1.6, z * 1.6, seed)) - 0.6); });
}
/** What is left of the hand of the maker: nothing is quite even. */
export const rough = (a: Clay, amp = 0.006, seed = 9): Clay => fold(a, amp, (x, y, z) => amp * noise(x * 2.6, y * 2.6, z * 2.6, seed));

export interface Face {
  /** length, width of the nose, how far it sticks out */ nose?: [number, number, number]; /** wide, open (0 = shut), corners up */ mouth?: [number, number, number];
  /** 1 = wide open, 0 = shut */ eyes?: number; /** size of the ears, 0 = under the hair */ ears?: number; /** bags, creases beside the mouth */ lines?: number; jaw?: number; cheeks?: number; brow?: number; /** pupils to the viewer's right */ look?: number; /** lower lip, teeth */ lips?: number;
}
/** Head around its middle between the eyes, 1 high from chin to crown, looking along z. Hair, hats and glasses come on top of it. */
export function head(o: Face = {}): Clay {
  const [nl, nw, no] = o.nose ?? [1, 1, 1], [mw, mo, mu] = o.mouth ?? [1, 0, 0.2], ear = o.ears ?? 1, jaw = o.jaw ?? 1, ch = o.cheeks ?? 1, br = o.brow ?? 1, lines = o.lines ?? 0.5, eye = o.eyes ?? 0.8, lips = o.lips ?? 1; const S = [1, -1] as const;
  const my = -0.3, skull = join(0.14, egg([0, 0.12, -0.06], [0.335, 0.385, 0.41]), egg([0, -0.15, 0.09], [0.265 * (0.5 + 0.5 * jaw), 0.33, 0.29]), ball([0, -0.42, 0.24], 0.085 * jaw), ...S.flatMap((x) => [limb([x * 0.21 * jaw, -0.22, 0.02], [x * 0.09 * jaw, -0.4, 0.2], 0.09), ball([x * 0.165, -0.1, 0.24], 0.085 * ch)]));
  let f = cut(skull, 0.07, ...S.map((x) => egg([x * 0.135, 0.035, 0.42], [0.108, 0.078, 0.09])));
  f = join(0.05, f, ...S.map((x) => rope([[x * 0.25, 0.07, 0.25, 0.03 * br], [x * 0.14, 0.125, 0.335, 0.036 * br], [x * 0.035, 0.09, 0.36, 0.03 * br]], 3)));
  const n1 = 0.05 - 0.2 * nl; f = join(0.035, f, limb([0, 0.075, 0.345], [0, n1 + 0.02, 0.36 + 0.115 * no], 0.034, 0.05 * nw), ball([0, n1, 0.37 + 0.11 * no], 0.062 * nw), ...S.map((x) => ball([x * 0.055 * nw, n1 - 0.012, 0.355 + 0.06 * no], 0.042 * nw)));
  f = cut(f, 0.012, ...S.map((x) => ball([x * 0.032 * nw, n1 - 0.06 * nw, 0.39 + 0.09 * no], 0.022 * nw)));
  if (mo > 0) { const h = 0.045 + 0.11 * mo; f = join(0.05, f, ring([0, my - h * 0.35, 0.335], [0, 0.12, 1], h * 0.75 + 0.05 * mw, 0.042 * lips)); f = cut(f, 0.03, egg([0, my - h * 0.35, 0.36], [0.1 * mw + 0.02, h, 0.24])); }
  else f = draw(join(0.03, f, rope([[-0.105 * mw, my + 0.03 * mu, 0.3, 0.016], [0, my + 0.018, 0.368, 0.03 * lips], [0.105 * mw, my + 0.03 * mu, 0.3, 0.016]], 3), rope([[-0.09 * mw, my + 0.02 * mu, 0.305, 0.014], [0, my - 0.04, 0.36, 0.034 * lips], [0.09 * mw, my + 0.02 * mu, 0.305, 0.014]], 3)), { p: [[-0.135 * mw, my + 0.07 * mu, 0.29], [-0.06 * mw, my - 0.004, 0.36], [0, my - 0.01, 0.385], [0.06 * mw, my - 0.004, 0.36], [0.135 * mw, my + 0.07 * mu, 0.29]], w: 0.02, depth: 0.035 });
  if (lines) f = draw(f, ...S.map((x) => ({ p: [[x * 0.085 * nw, n1 + 0.02, 0.38], [x * 0.155, my + 0.05, 0.33], [x * 0.165 * max(1, mw * 0.9), my - 0.05, 0.27]], w: 0.024, depth: 0.03 * lines })));
  const e = 0.092, lid = 0.018; f = join(0.006, f, ...S.flatMap((x) => { const c: P3 = [x * 0.14, 0.03, 0.262]; const l: Clay[] = [cut(ball(c, e), 0.004, ...(eye > 0.25 ? [ball(add(c, unit([0.16 * (o.look ?? 0), -0.02, 1]), e * 1.02), 0.03)] : []))]; const cap = (up: boolean, by: number): Clay => shape(c, e + lid, (px, py, pz) => { const dx = px - c[0], dy = py - c[1], dz = pz - c[2], w = up ? dy * cos(by) - dz * sin(by) : -dy * cos(by) - dz * sin(by); return max(hypot(dx, dy, dz) - e - lid, -w); }); l.push(cap(true, 1.15 * eye - 0.55), cap(false, 0.62 * eye - 0.2)); return l; }));
  if (ear > 0) f = join(0.02, f, ...S.map((x) => { const m = turn(x * 1.0, 0, 0), c: P3 = [x * 0.355, -0.03, -0.03], q = (u: number, v: number, w: number) => out(c, m, ear, [u, v, w]); return cut(join(0.02, egg(c, [0.075 * ear, 0.135 * ear, 0.035 * ear], m), rope([[...q(-x * 0.045, 0.03, 0.02), 0.022 * ear], [...q(-x * 0.03, 0.125, 0.012), 0.024 * ear], [...q(x * 0.05, 0.12, 0.015), 0.026 * ear], [...q(x * 0.085, 0.02, 0.02), 0.026 * ear], [...q(x * 0.045, -0.085, 0.015), 0.026 * ear], [...q(-x * 0.02, -0.13, 0.015), 0.034 * ear]], 3)), 0.02, egg(q(-x * 0.005, 0.01, 0.045), [0.042 * ear, 0.075 * ear, 0.03 * ear], m)); }));
  return f;
}

/** Grooves (depth > 0) or ridges on a piece as somebody in front of it sees them: every line a row of [x, y], the way in is -z. */
export function lines(a: Clay, w: number, depth: number, ...l: (readonly [number, number])[][]): Clay { return draw(a, ...l.map((p) => ({ p: p.map(([x, y]) => onto(a, [x, y, a.c[2] + a.r + 0.2], [0, 0, -1])), w, depth }))); }
/** Arm in cloth from a to b, open at the end b: long soft folds that wind a little, a hem of its own if wanted. */
export function arm(a: P3, b: P3, ra: number, rb: number, o: { n?: number; wind?: number; deep?: number; seed?: number; cuff?: number; ends?: boolean } = {}): Clay {
  const u = unit(sub(b, a)), L = hypot(...sub(b, a)), m = aim(u, abs(u[2]) > 0.8 ? [0, 1, 0] : [0, 0, 1]), n = o.n ?? 6, sd = o.seed ?? 1, deep = o.deep ?? 0.07, base = o.ends ? limb(a, b, ra, rb) : join(0.02, ball(a, ra), rod(a, b, ra, rb, 0.04));
  const l: Line[] = []; for (let i = 0; i < n; i++) { const r1 = noise(i * 3.7, 1.5, 2.5, sd), r2 = noise(i * 2.3, 7.5, 1.5, sd), r3 = noise(i * 1.9, 3.5, 8.5, sd), th = ((i + 0.6 * r1) / n) * 2 * PI, t0 = 0.02 + 0.22 * (r2 + 1), t1 = min(0.94, t0 + 0.4 + 0.25 * (r3 + 1)), w = (o.wind ?? 0.6) * (0.7 + 0.5 * r1); const p = [0, 0.33, 0.66, 1].map((q) => { const t = t0 + (t1 - t0) * q, A = th + w * (q - 0.5) * 2, R = ra + (rb - ra) * t; return add(add(add(a, u, L * t), m.x, R * sin(A)), m.z, R * cos(A)); }); l.push({ p, w: 0.075, depth: deep * (0.75 + 0.35 * r2) }, { p: p.map((q) => { const c = add(a, u, dot(sub(q, a), u)), e = sub(q, c), k = 0.42, y = cross(u, e); return add(add(c, e, Math.cos(k)), y, Math.sin(k)); }), w: 0.11, depth: -deep * 0.5 }); }
  let s: Clay = draw(base, ...l); if (o.cuff) { const q = add(b, u, -o.cuff); s = join(0.01, s, rod(add(b, u, -o.cuff * 0.8), b, rb + 0.035, rb + 0.035, 0.03)); s = cut(s, 0.02, ring(q, u, rb + 0.03, 0.035)); } return s;
}
/** Bare arm: upper arm and forearm with their muscles. */
export function bare(a: P3, e: P3, w: P3, ra: number, rw: number, strong = 0): Clay { const M = mix(a, e, 0.5), F = mix(e, w, 0.3), k = 0.02 + 0.06 * strong, o = unit(sub(M, mix(a, w, 0.5))); return join(0.12, limb(a, e, ra, ra * 0.82), ball(add(M, o, -k), ra * (0.96 + 0.1 * strong)), limb(e, w, ra * 0.82, rw), ball(F, ra * (0.86 + 0.1 * strong))); }
/** What stays of a body behind the front wall of its tray (its top edge at y, its front at z). */
export const tucked = (a: Clay, y: number, x: number): Clay => cut(a, 0.01, tile([x, y - 3, 5.2], [9, 3, 1.9], 0.01));
export { curve, puff };
