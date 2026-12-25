/** Signs and advertising boards as the models round the big square need them: boxes with lit letters, printed banners in their frames, walls of lamps that follow a curve. */
import { Geo, type V3 } from '../../core/geo.ts';
import { defineMaterial, Emit } from '../../core/materials.ts';
import { addWrap, wrapPanels, type ScreenPanel } from '../../world/screens.ts';
import { Face, beam, pathOffset, rect, reveal, ringArea, slab } from './kit.ts';
import { letters, lettersWidth, type CutName, type LetterOpts, type Sheet } from './letters.ts';
import { L, M } from './mats.ts';

type C3 = [number, number, number];
/** Letters or boxes that glow after dark. */
export const lit = (name: string, color: C3, emit = 2.4, glow: C3 = color): number => defineMaterial(`lm.sign.${name}`, { color, rough: 0.45, emissive: glow, emit, channel: Emit.Night, noSnow: true });
export const paint = (name: string, color: C3, rough = 0.5): number => defineMaterial(`lm.sign.${name}`, { color, rough, noSnow: true });
export const INK = { white: lit('white', [0.93, 0.93, 0.91], 2.6), black: paint('black', [0.03, 0.03, 0.035]), red: lit('red', [0.78, 0.055, 0.06], 2.2), yellow: lit('yellow', [0.98, 0.83, 0.05], 2.4), orange: lit('orange', [0.98, 0.5, 0.05], 2.4), gold: lit('gold', [0.8, 0.6, 0.25], 1.3), green: lit('green', [0.16, 0.8, 0.4], 2.2), blue: lit('blue', [0.12, 0.35, 0.85], 2.2), sky: lit('sky', [0.55, 0.85, 1], 1.6), azure: lit('azure', [0.02, 0.47, 0.77], 2) };
/** Sign boxes in a bank's blue: the face shines a little at night, the letters on it more. */ export const AZURE_BOX = lit('azurebox', [0.01, 0.4, 0.68], 0.55);
export const CASE = defineMaterial('lm.sign.case', { color: [0.07, 0.072, 0.078], rough: 0.5, metal: 0.4, noSnow: true }), FRAME = defineMaterial('lm.sign.frame', { color: [0.86, 0.87, 0.87], rough: 0.42 });

/** A curved front as a sheet to write on: u runs along a plan path walked with the building on the left, d outwards. */
export class PathSheet implements Sheet {
  private readonly s: number[] = [0]; readonly len: number;
  constructor(private readonly path: number[], private readonly y = 0) { for (let i = 2; i < path.length; i += 2) this.s.push(this.s[this.s.length - 1]! + Math.hypot(path[i]! - path[i - 2]!, path[i + 1]! - path[i - 1]!)); this.len = this.s[this.s.length - 1]!; }
  p(u: number, v: number, d = 0): V3 {
    const n = this.s.length, P = this.path, dir = (i: number): [number, number] => { const a = Math.max(0, Math.min(n - 2, i)), x = P[a * 2 + 2]! - P[a * 2]!, z = P[a * 2 + 3]! - P[a * 2 + 1]!, l = Math.hypot(x, z) || 1; return [x / l, z / l]; };
    let i = 0; while (i < n - 2 && this.s[i + 1]! < u) i++; const l = this.s[i + 1]! - this.s[i]!, t = (u - this.s[i]!) / l, [dx, dz] = dir(i);
    // the normal turns evenly from corner to corner, so that writing does not break at the joints
    const a = dir(i - 1), b = dir(i + 1), k = Math.max(0, Math.min(1, t)), n0 = [(a[0] + dx) / 2, (a[1] + dz) / 2], n1 = [(b[0] + dx) / 2, (b[1] + dz) / 2]; let tx = n0[0]! + (n1[0]! - n0[0]!) * k, tz = n0[1]! + (n1[1]! - n0[1]!) * k; const q = Math.hypot(tx, tz) || 1; tx /= q; tz /= q;
    return [P[i * 2]! + dx * l * t - tz * d, this.y + v, P[i * 2 + 1]! + dz * l * t + tx * d];
  }
}

/** Raised name on a sheet; returns its width. In the far model only a bar of the same colour is left of it. */
export function name(g: Geo, hi: boolean, f: Sheet, cut: CutName, t: string, u: number, v: number, h: number, face: number, o: LetterOpts = {}): number {
  const w = lettersWidth(cut, t, h, o.track ?? 0, o.sx ?? 1); if (hi) letters(g, f, cut, t, u, v, h, { depth: 0.09, side: CASE, ...o, face });
  else { const a = o.center ? u - w / 2 : u, d = (o.d ?? 0.01) + (o.depth ?? 0.09); g.use(face); g.quad(f.p(a, v + h * 0.22, d), f.p(a + w, v + h * 0.22, d), f.p(a + w, v + h * 0.8, d), f.p(a, v + h * 0.8, d)); }
  return w;
}
/** The same, squeezed as far as needed to stand between u0 and u1, in the middle of them. */
export function fit(g: Geo, hi: boolean, f: Sheet, cut: CutName, t: string, u0: number, u1: number, v: number, h: number, face: number, o: LetterOpts = {}): number { const w = lettersWidth(cut, t, h, o.track ?? 0, 1); return name(g, hi, f, cut, t, (u0 + u1) / 2, v, h, face, { ...o, center: true, sx: Math.min(o.sx ?? 1, (u1 - u0) / w) }); }
/** Box with a coloured face, held off the wall: face, rim and sides. */
export function box(g: Geo, hi: boolean, f: Face, u0: number, v0: number, u1: number, v1: number, d0: number, d1: number, face: number, rim = CASE, t = 0.07): void {
  if (!hi) { g.use(face); slab(g, f, u0, v0, u1, v1, d0, d1); return; }
  g.use(rim); slab(g, f, u0, v0, u0 + t, v1, d0, d1); slab(g, f, u1 - t, v0, u1, v1, d0, d1); slab(g, f, u0 + t, v0, u1 - t, v0 + t, d0, d1, 'lr'); slab(g, f, u0 + t, v1 - t, u1 - t, v1, d0, d1, 'lr');
  g.use(face); g.quad(f.p(u0 + t, v0 + t, d1 - 0.03), f.p(u1 - t, v0 + t, d1 - 0.03), f.p(u1 - t, v1 - t, d1 - 0.03), f.p(u0 + t, v1 - t, d1 - 0.03));
}
/** Printed banner in a white frame with a row of lamps on arms along its top. `list` = 48 + n for advert n. Returns the panel for the light it throws. */
export function banner(g: Geo, hi: boolean, f: Face, u0: number, v0: number, u1: number, v1: number, d0: number, d1: number, list: number, ox = 0, oz = 0, t = 0.38, lamps = true): ScreenPanel {
  const a = f.p(u0 + t, 0, d1 - 0.05), b = f.p(u1 - t, 0, d1 - 0.05); addWrap(g, [a[0], a[2], b[0], b[2]], f.o[1] + v0 + t, f.o[1] + v1 - t, list, true); g.use(FRAME);
  if (!hi) slab(g, f, u0, v0, u1, v1, d0, d1 - 0.07);
  else { slab(g, f, u0, v0, u0 + t, v1, d0, d1); slab(g, f, u1 - t, v0, u1, v1, d0, d1); slab(g, f, u0 + t, v0, u1 - t, v0 + t, d0, d1, 'lr'); slab(g, f, u0 + t, v1 - t, u1 - t, v1, d0, d1, 'lr'); reveal(g, f, rect(u0 + t, v0 + t, u1 - t, v1 - t), d1, d1 - 0.05);
    if (lamps) { const n = Math.max(2, Math.round((u1 - u0) / 2.6)); for (let i = 0; i < n; i++) { const u = u0 + ((i + 0.5) / n) * (u1 - u0); g.use(CASE); g.tube([f.p(u, v0 + 0.1, d1), f.p(u, v0 - 0.12, d1 + 0.75)], 0.028, 4, false); g.use(CASE); slab(g, f, u - 0.17, v0 - 0.24, u + 0.17, v0 - 0.06, d1 + 0.66, d1 + 0.92); g.use(M.lampWhite); g.quad(f.p(u - 0.14, v0 - 0.055, d1 + 0.9), f.p(u + 0.14, v0 - 0.055, d1 + 0.9), f.p(u + 0.14, v0 - 0.055, d1 + 0.68), f.p(u - 0.14, v0 - 0.055, d1 + 0.68)); } } }
  const x = (a[0] + b[0]) / 2, z = (a[2] + b[2]) / 2; return { x: x + ox, y: f.o[1] + (v0 + v1) / 2, z: z + oz, yaw: Math.atan2(-f.nx, -f.nz), w: u1 - u0 - 2 * t, h: v1 - v0 - 2 * t, list, bare: true, print: true };
}
/** Part of a plan path between two shares of its length. */
export function cutPath(p: readonly number[], t0: number, t1: number): number[] {
  const n = p.length / 2, s = [0]; for (let i = 1; i < n; i++) s.push(s[i - 1]! + Math.hypot(p[i * 2]! - p[i * 2 - 2]!, p[i * 2 + 1]! - p[i * 2 - 1]!)); const a = t0 * s[n - 1]!, b = t1 * s[n - 1]!, at = (t: number): [number, number] => { let i = 0; while (i < n - 2 && s[i + 1]! < t) i++; const f = (t - s[i]!) / (s[i + 1]! - s[i]!); return [p[i * 2]! + (p[i * 2 + 2]! - p[i * 2]!) * f, p[i * 2 + 1]! + (p[i * 2 + 3]! - p[i * 2 + 1]!) * f]; };
  const o = [...at(a)]; for (let i = 0; i < n; i++) if (s[i]! > a + 0.01 && s[i]! < b - 0.01) o.push(p[i * 2]!, p[i * 2 + 1]!); return [...o, ...at(b)];
}
/** Wall of lamps along a plan path: lit face, dark lip, cabinet `deep` metres thick with its back. Very long ones show the same picture `times` times side by side. */
export function ledWall(g: Geo, hi: boolean, path: number[], y0: number, y1: number, list: number, deep = 0.55, lip = 0.16, times = 1): void {
  for (let k = 0; k < times; k++) addWrap(g, times > 1 ? cutPath(path, k / times, (k + 1) / times) : path, y0, y1, list); const out = pathOffset(path, hi ? 0.05 : 0.02), back = pathOffset(path, -deep), n = path.length / 2, P = (p: number[], i: number, y: number): V3 => [p[i * 2]!, y, p[i * 2 + 1]!]; g.use(CASE);
  for (let i = 0; i + 1 < n; i++) {
    g.quad(P(back, i + 1, y0 - lip), P(back, i, y0 - lip), P(back, i, y1 + lip), P(back, i + 1, y1 + lip));
    g.quad(P(out, i, y1 + lip), P(out, i + 1, y1 + lip), P(back, i + 1, y1 + lip), P(back, i, y1 + lip)); g.quad(P(back, i, y0 - lip), P(back, i + 1, y0 - lip), P(out, i + 1, y0 - lip), P(out, i, y0 - lip));
    for (const [a, b] of [[y0 - lip, y0], [y1, y1 + lip]] as const) g.quad(P(out, i, a), P(out, i + 1, a), P(out, i + 1, b), P(out, i, b)); if (!hi) continue;
    g.quad(P(out, i, y0), P(out, i + 1, y0), P(path, i + 1, y0), P(path, i, y0)); g.quad(P(path, i, y1), P(path, i + 1, y1), P(out, i + 1, y1), P(out, i, y1));
  }
  for (const e of [0, 1]) { const i = e ? n - 1 : 0, j = e ? n - 2 : 1, dx = path[j * 2]! - path[i * 2]!, dz = path[j * 2 + 1]! - path[i * 2 + 1]!, l = Math.hypot(dx, dz), sx = (-dx / l) * lip, sz = (-dz / l) * lip, S = (p: V3): V3 => [p[0] + sx, p[1], p[2] + sz], a = S(P(back, i, y0 - lip)), b = S(P(out, i, y0 - lip)), c = S(P(out, i, y1 + lip)), d = S(P(back, i, y1 + lip)), fl = (...q: [V3, V3, V3, V3]) => (e ? g.quad(q[1], q[0], q[3], q[2]) : g.quad(...q));
    fl(a, b, c, d); fl(b, P(out, i, y0 - lip), P(out, i, y1 + lip), c); fl(S(P(back, i, y1 + lip)), c, P(out, i, y1 + lip), P(back, i, y1 + lip)); fl(P(back, i, y0 - lip), P(out, i, y0 - lip), b, a); }
}
export { wrapPanels };
/** Horizontal rods in front of a wall, as the metal trellis and ledges on glass fronts have them. */
export function rods(g: Geo, f: Face, u0: number, u1: number, vs: number[], d: number, r = 0.05, every = 0, metal = L.alu): void {
  g.use(metal); for (const v of vs) beam(g, f.p(u0, v, d), f.p(u1, v, d), r, r, [0, 1, 0]); if (every) for (let u = u0 + r; u <= u1; u += every) beam(g, f.p(u, vs[0]!, d), f.p(u, vs[vs.length - 1]!, d), r, r, [f.nx, 0, f.nz], false); for (const u of [u0 + 0.1, u1 - 0.1]) for (const v of vs) beam(g, f.p(u, v, 0), f.p(u, v, d), r, r, [0, 1, 0], false);
}
/** Closed prism that may be given in either direction. */
export const prism = (g: Geo, ring: number[], y0: number, y1: number, top = true, bottom = true): void => { const r = ringArea(ring) <= 0 ? ring : ring.flatMap((_, i) => (i % 2 ? [] : [ring[ring.length - 2 - i]!, ring[ring.length - 1 - i]!])); g.extrude(r, y0, y1, { top, bottom }); };
