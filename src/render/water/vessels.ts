/** What sails, steams and motors about the harbour. Bow to +X, starboard to +Z, waterline at y = 0. */
import { rng } from '../../core/geo.ts';
import { hull } from './craft.ts';
import { M, paint, Shell, type Skin } from './shell.ts';

type V3 = [number, number, number]; type Station = [number, number, number, number];
const WHITE = paint(0.70, 0.70, 0.685, M.Gloss), GREEN = paint(0.010, 0.042, 0.030, M.Gloss), BLACK = paint(0.018, 0.018, 0.02, M.Gloss), BUFF = paint(0.50, 0.27, 0.06, M.Gloss), NAVY = paint(0.012, 0.026, 0.085, M.Gloss), DECK = paint(0.17, 0.18, 0.175), TEAK = paint(0.34, 0.225, 0.12, M.Plank), STEEL = paint(0.5, 0.51, 0.52, M.Gloss), GREY = paint(0.36, 0.37, 0.37), ORANGE = paint(0.72, 0.15, 0.015), YELLOW = paint(0.72, 0.44, 0.02, M.Gloss), OWN = paint(-1, 0, 0, M.Gloss);
/** Windows; the colour is their light at night. */
const LIT = paint(1.0, 0.70, 0.38, M.Pane), DIM = paint(0.16, 0.12, 0.07, M.Pane), TUBE = paint(4.6, 3.7, 2.4, M.Pane);

const COATS: Skin[] = [paint(0.02, 0.03, 0.08), paint(0.33, 0.03, 0.03), paint(0.55, 0.54, 0.5), paint(0.05, 0.05, 0.055), paint(0.3, 0.23, 0.13), paint(0.03, 0.16, 0.17), paint(0.6, 0.38, 0.05), paint(0.16, 0.2, 0.27)], SKIN = [paint(0.52, 0.33, 0.23), paint(0.3, 0.17, 0.1), paint(0.1, 0.055, 0.035)], HAIR = [paint(0.03, 0.02, 0.015), paint(0.12, 0.07, 0.03), paint(0.35, 0.24, 0.1), paint(0.45, 0.44, 0.42)];
/** Somebody on board, seen from the next boat at best. */
function folk(s: Shell, x: number, y: number, z: number, yaw: number, r: () => number, sits = false): void {
  const pick = <T>(l: readonly T[]) => l[Math.floor(r() * l.length)]!, coat = pick(COATS), legs = r() < 0.5 ? paint(0.03, 0.04, 0.08) : paint(0.12, 0.11, 0.1), size = 0.92 + 0.14 * r(), h = sits ? 0.45 : 0.82 * size; s.at(x, y, z, yaw);
  if (sits) s.box(0.2, 0, 0.34, 0.5, 0.36, 0.16, legs).box(0.42, 0, 0, 0.13, 0.32, 0.36, legs); else s.box(0, -0.09, 0, 0.15, 0.14, h, legs, null).box(0, 0.09, 0, 0.15, 0.14, h, legs, null);
  s.turned(0, 0, [[h, 0.15], [h + 0.22, 0.17], [h + 0.5, 0.2], [h + 0.6, 0.09], [h + 0.66, 0.06]], 7, coat); for (const q of [-1, 1]) s.bar([0, h + 0.5, 0.21 * q], [0.12, h + 0.06, 0.25 * q], 0.05, coat); s.ball(0.02, h + 0.77, 0, 0.115, 5, 7, pick(SKIN)); s.ball(-0.02, h + 0.8, 0, 0.12, 4, 7, pick(HAIR)); s.at(0, 0, 0);
}
/** Railing along an outline: posts and three bars. */
function rail(s: Shell, p: readonly number[], y: number, h: number, every: number, k: Skin, closed = true, bars = 3): void {
  const n = p.length / 2; for (let i = 0; i < (closed ? n : n - 1); i++) { const j = (i + 1) % n, ax = p[i * 2]!, az = p[i * 2 + 1]!, bx = p[j * 2]!, bz = p[j * 2 + 1]!, l = Math.hypot(bx - ax, bz - az), m = Math.max(1, Math.round(l / every)); for (let b = 1; b <= bars; b++) s.bar([ax, y + (h * b) / bars, az], [bx, y + (h * b) / bars, bz], b === bars ? 0.035 : 0.018, k, b === bars ? 4 : 3); for (let q = 0; q < m; q++) { const x = ax + ((bx - ax) * q) / m, z = az + ((bz - az) * q) / m; s.bar([x, y, z], [x, y + h, z], 0.025, k, 3); } }
}
/** Panes in a straight wall, on both sides of the boat. */
const panes = (s: Shell, from: number, to: number, n: number, z: number, y: number, h: number, fill: number, k: Skin) => { const step = (to - from) / n; for (let i = 0; i < n; i++) for (const q of [-1, 1]) { const x = from + (i + 0.5) * step, w = (step * fill) / 2; s.quad([x - w, y, z * q], [x + w, y, z * q], [x + w, y + h, z * q], [x - w, y + h, z * q], k); } };
const across = (s: Shell, x: number, w: number, y: number, h: number, k: Skin, lean = 0) => s.quad([x, y, -w], [x, y, w], [x + lean, y + h, w], [x + lean, y + h, -w], k);
const strake = (s: Shell, st: Station[], down: number, t: number, k: Skin) => { for (let i = 1; i < st.length; i++) for (const q of [-1, 1]) { const a = st[i - 1]!, b = st[i]!; s.bar([a[0], a[2] - down, a[1] * q], [b[0], b[2] - down, b[1] * q], t, k); } };
const closeBow = (s: Shell, st: Station[], k: Skin) => { const [x, w, h, b] = st[st.length - 1]!; s.quad([x, -0.15, b], [x, -0.15, -b], [x, h, -w], [x, h, w], k); };
const mirror = (half: number[]): number[] => { const back: number[] = []; for (let i = half.length - 2; i >= 0; i -= 2) back.push(half[i]!, -half[i + 1]!); return [...half, ...back]; };

const FERRY: Station[] = [[-19.5, 1.7, 2.35, 0.3], [-18.7, 3.0, 2.15, 1.1], [-16.6, 4.3, 1.88, 2.6], [-12, 5.0, 1.66, 4.2], [-5, 5.2, 1.6, 4.8], [5, 5.2, 1.6, 4.8], [12, 5.0, 1.66, 4.2], [16.6, 4.3, 1.88, 2.6], [18.7, 3.0, 2.15, 1.1], [19.5, 1.7, 2.35, 0.3]];
/** Island ferry: the same at both ends, a closed deck below, an open one above, a wheelhouse for either direction. */
export function ferry(): Shell {
  const s = new Shell(), r = rng(41); hull(s, FERRY, WHITE, DECK, GREEN); closeBow(s, FERRY, WHITE); strake(s, FERRY, 0.1, 0.13, BLACK); strake(s, FERRY, 0.75, 0.07, BLACK);
  const walls = mirror([-14.6, 3.1, -12.7, 4.72, 12.7, 4.72, 14.6, 3.1]), slab = mirror([-17.5, 2.4, -14.8, 4.55, -11, 5.12, 11, 5.12, 14.8, 4.55, 17.5, 2.4]), inner = slab.map((v) => v * 0.982);
  s.block(walls, 1.55, 4.36, () => WHITE, null); panes(s, -12.5, 12.5, 12, 4.745, 2.5, 1.25, 0.72, LIT); for (const q of [-1, 1]) { across(s, 14.63 * q, 1.7, 1.66, 2.3, LIT); s.bar([14.7 * q, 4.02, -1.8], [14.7 * q, 4.02, 1.8], 0.08, GREEN); for (const w of [-1, 1]) s.quad([12.85 * q, 2.5, 4.62 * w], [14.45 * q, 2.5, 3.26 * w], [14.45 * q, 3.75, 3.26 * w], [12.85 * q, 3.75, 4.62 * w], LIT); }
  for (const w of [-1, 1]) s.quad([-12.7, 4.05, 4.74 * w], [12.7, 4.05, 4.74 * w], [12.7, 4.25, 4.74 * w], [-12.7, 4.25, 4.74 * w], GREEN);
  s.block(slab, 4.36, 4.58, () => WHITE, TEAK); s.block(slab, 4.35, 4.352, () => WHITE, GREY); rail(s, inner, 4.58, 1.08, 1.9, WHITE); for (const q of [-1, 1]) for (const w of [-1, 1]) s.bar([16.2 * q, 1.9, 3.4 * w], [16.2 * q, 4.4, 3.4 * w], 0.07, WHITE, 6);
  // canopy, lamps under it, benches
  s.block(mirror([-12.6, 4.0, -11.6, 4.95, 11.6, 4.95, 12.6, 4.0]), 7.02, 7.2, () => WHITE, GREY); s.quad([-12.5, 7.01, -4.9], [12.5, 7.01, -4.9], [12.5, 7.01, 4.9], [-12.5, 7.01, 4.9], WHITE);
  for (let i = 0; i < 7; i++) for (const w of [-1, 1]) { const x = -11.4 + i * 3.8; s.bar([x, 4.58, 4.86 * w], [x, 7.02, 4.86 * w], 0.05, WHITE, 5); s.quad([x + 1.5, 6.97, 2.4 * w], [x + 2.3, 6.97, 2.4 * w], [x + 2.3, 6.97, 2.4 * w + 0.16], [x + 1.5, 6.97, 2.4 * w + 0.16], TUBE); }
  for (let i = 0; i < 8; i++) for (const w of [-1, 1]) { const x = -11 + i * 3.05 + (i > 3 ? 0.65 : 0); s.box(x, 2.9 * w, 4.98, 0.42, 2.3, 0.06, TEAK).box(x - 0.2, 2.9 * w, 5.0, 0.06, 2.3, 0.5, TEAK); if (r() < 0.7) folk(s, x + 0.02, 4.58, (2.2 + 1.5 * r()) * w, 0, r, true); }
  s.box(0, 0, 4.58, 5.2, 2.5, 2.44, WHITE, null); for (const w of [-1, 1]) s.quad([-1.9, 5.4, 1.27 * w], [1.9, 5.4, 1.27 * w], [1.9, 6.4, 1.27 * w], [-1.9, 6.4, 1.27 * w], LIT);
  // wheelhouses, funnel, boats, mast
  for (const q of [-1, 1]) { const x = 10.1 * q, f = (a: number) => x + a * q; s.block([f(-1.5), -1.75, f(0.9), -1.75, f(1.6), -1.0, f(1.6), 1.0, f(0.9), 1.75, f(-1.5), 1.75], 7.2, 9.62, () => WHITE, null); s.block([f(-1.75), -2.05, f(1.1), -2.05, f(2.0), -1.15, f(2.0), 1.15, f(1.1), 2.05, f(-1.75), 2.05], 9.62, 9.78, () => WHITE, GREY); across(s, f(1.63), 0.95, 8.35, 0.98, DIM); for (const w of [-1, 1]) { s.quad([f(0.96), 8.35, 1.73 * w], [f(1.6), 8.35, 1.06 * w], [f(1.6), 9.33, 1.06 * w], [f(0.96), 9.33, 1.73 * w], DIM); s.quad([f(-1.2), 8.35, 1.78 * w], [f(0.75), 8.35, 1.78 * w], [f(0.75), 9.33, 1.78 * w], [f(-1.2), 9.33, 1.78 * w], DIM); } s.bar([f(-0.6), 9.78, 0.9], [f(-0.6), 11.6, 0.9], 0.03, WHITE); }
  s.turned(0, 0, [[7.2, 0.98], [10.7, 0.86]], 16, BUFF, false); s.turned(0, 0, [[10.7, 0.88], [11.5, 0.84]], 16, BLACK); s.turned(0, 0, [[9.9, 0.91], [10.15, 0.9]], 16, WHITE, false);
  for (const x of [-4.6, 4.6]) for (const w of [-1, 1]) { s.at(x, 7.55, 3.75 * w); hull(s, [[-2.4, 0.25, 0.75, 0.05], [-1.5, 0.78, 0.6, 0.35], [0, 0.95, 0.55, 0.5], [1.5, 0.78, 0.6, 0.35], [2.4, 0.05, 0.78, 0.02]], WHITE, ORANGE, WHITE); s.box(0, 0, 0.5, 2.6, 0.9, 0.22, ORANGE); s.at(0, 0, 0); for (const d of [-1.6, 1.6]) { s.bar([x + d, 7.2, 3.0 * w], [x + d, 9.1, 3.2 * w], 0.06, WHITE); s.bar([x + d, 9.1, 3.2 * w], [x + d, 8.7, 4.1 * w], 0.05, WHITE); } }
  s.bar([2.6, 7.2, 0], [2.6, 14.2, 0], 0.07, WHITE, 6); s.bar([2.6, 12.2, -1.1], [2.6, 12.2, 1.1], 0.035, WHITE); s.box(2.6, 0, 11.1, 0.25, 1.7, 0.18, GREY); for (const x of [-8, 8]) for (const w of [-1, 1]) s.ball(x, 5.25, 5.08 * w, 0.3, 4, 8, ORANGE);
  return s;
}
/** The ones who stand outside while the weather is good: at the rails, most of them towards one end. */
export function ferryFolk(): Shell {
  const s = new Shell(), r = rng(77);
  for (let i = 0; i < 26; i++) { const q = r() < 0.65 ? 1 : -1, x = (13 + 3.6 * r()) * q, lim = Math.min(4.3, 4.4 - (Math.abs(x) - 14.6) * 0.75), w = r() < 0.5 ? -1 : 1; folk(s, x, 4.58, lim * w * (0.35 + 0.65 * Math.sqrt(r())), q > 0 ? (r() - 0.5) * 2 : Math.PI + (r() - 0.5) * 2, r); } for (let i = 0; i < 10; i++) { const w = r() < 0.5 ? -1 : 1; folk(s, -10 + 20 * r(), 4.58, 4.5 * w, (w * Math.PI) / 2 + (r() - 0.5), r); } return s;
}
export function ferryFar(): Shell {
  const s = new Shell(), st = [FERRY[0]!, FERRY[2]!, FERRY[4]!, FERRY[5]!, FERRY[7]!, FERRY[9]!]; hull(s, st, WHITE, DECK, GREEN); s.block(mirror([-14.6, 3.1, -12.7, 4.72, 12.7, 4.72, 14.6, 3.1]), 1.55, 4.36, () => WHITE, null); panes(s, -12.5, 12.5, 4, 4.76, 2.5, 1.25, 0.8, LIT); s.block(mirror([-17.5, 2.4, -14.8, 4.55, 14.8, 4.55, 17.5, 2.4]), 4.36, 5.4, () => paint(0.42, 0.42, 0.41), TEAK); s.box(0, 0, 4.58, 22, 6, 2.44, paint(0.09, 0.085, 0.08), null); for (const w of [-1, 1]) s.quad([-11, 6.7, 3.02 * w], [11, 6.7, 3.02 * w], [11, 6.95, 3.02 * w], [-11, 6.95, 3.02 * w], LIT);
  s.box(0, 0, 7.02, 24.5, 9.9, 0.18, WHITE, GREY); for (const q of [-1, 1]) { s.box(10.1 * q, 0, 7.2, 3, 3.5, 1.15, WHITE, null).box(10.1 * q, 0, 8.35, 2.95, 3.45, 1.0, DIM, null).box(10.1 * q, 0, 9.35, 3.5, 4.0, 0.4, WHITE); } s.turned(0, 0, [[7.2, 0.98], [10.7, 0.86]], 8, BUFF, false); s.turned(0, 0, [[10.7, 0.88], [11.5, 0.84]], 8, BLACK); for (const w of [-1, 1]) s.box(0, 3.75 * w, 7.6, 11, 1.4, 0.7, WHITE); s.bar([2.6, 7.2, 0], [2.6, 14.2, 0], 0.09, WHITE, 3); return s;
}

/** Car ferry to the island airport: a flat deck between two narrow houses, the bridge across them. */
export function shuttle(): Shell {
  const s = new Shell(), r = rng(7), st: Station[] = [[-15, 4.4, 1.6, 3.2], [-13, 5.0, 1.45, 4.4], [0, 5.2, 1.4, 4.9], [13, 5.0, 1.45, 4.4], [15, 4.4, 1.6, 3.2]]; hull(s, st, NAVY, paint(0.1, 0.1, 0.1, M.Tarmac), BLACK); closeBow(s, st, NAVY); strake(s, st, 0.1, 0.14, BLACK);
  for (const w of [-1, 1]) { s.box(0, 4.1 * w, 1.4, 19, 1.7, 2.7, WHITE, GREY); s.quad([-9.5, 3.72, 4.97 * w], [9.5, 3.72, 4.97 * w], [9.5, 3.95, 4.97 * w], [-9.5, 3.95, 4.97 * w], NAVY); } panes(s, -8.8, 8.8, 9, 4.98, 2.25, 1.0, 0.7, LIT); for (const q of [-1, 1]) { s.quad([15 * q, 1.62, -3.4], [15 * q, 1.62, 3.4], [16.6 * q, 3.1, 3.4], [16.6 * q, 3.1, -3.4], GREY); for (const w of [-1, 1]) s.bar([13.4 * q, 1.5, 3.6 * w], [13.4 * q, 4.4, 3.6 * w], 0.12, YELLOW, 6); }
  for (const x of [-1.8, 1.8]) for (const w of [-1, 1]) s.bar([x, 4.1, 3.6 * w], [x, 6.4, 1.9 * w], 0.14, WHITE, 6); s.box(0, 0, 6.3, 5.4, 7.4, 0.2, WHITE, GREY); s.box(0, 0, 6.5, 4.0, 4.4, 1.0, WHITE, null).box(0, 0, 7.5, 3.95, 4.35, 1.05, DIM, null).box(0, 0, 8.55, 4.6, 5.0, 0.2, WHITE, GREY); s.bar([0, 8.7, 0], [0, 12.4, 0], 0.06, WHITE, 5); s.box(0, 0, 10.6, 0.2, 1.4, 0.15, GREY); rail(s, [-2.6, -3.6, 2.6, -3.6, 2.6, 3.6, -2.6, 3.6], 6.5, 1.0, 1.7, WHITE);
  const car = (x: number, z: number, k: Skin) => { s.at(x, 1.42, z); s.box(0, 0, 0.25, 4.4, 1.75, 0.6, k).box(-0.2, 0, 0.85, 2.3, 1.55, 0.55, paint(0, 0, 0, M.Pane), k); for (const a of [-1.4, 1.4]) for (const b of [-0.8, 0.8]) s.bar([a, 0.3, b - 0.1], [a, 0.3, b + 0.1], 0.3, BLACK, 8); s.at(0, 0, 0); };
  car(-9, -1.6, paint(0.6, 0.6, 0.6, M.Gloss)); car(-3.4, -1.5, paint(0.03, 0.03, 0.035, M.Gloss)); car(5.5, -1.6, paint(0.25, 0.02, 0.02, M.Gloss)); car(-7.4, 1.6, paint(0.02, 0.05, 0.14, M.Gloss)); s.at(4.4, 1.42, 1.55).box(0, 0, 0.35, 8.2, 2.1, 0.9, WHITE).box(0, 0, 1.25, 8.1, 2.06, 0.8, DIM, null).box(0, 0, 2.05, 8.2, 2.1, 0.25, WHITE).at(0, 0, 0); for (let i = 0; i < 7; i++) folk(s, -12.5 + 25 * r(), 1.43, (r() - 0.5) * 1.6, r() * 6, r); return s;
}

/** Sightseeing boat: glass all round below, people on the roof. */
export function tour(): Shell {
  const s = new Shell(), r = rng(19), st: Station[] = [[-12.4, 2.7, 1.5, 2.3], [-8, 3.1, 1.45, 2.8], [0, 3.2, 1.5, 2.9], [6, 2.9, 1.75, 2.1], [10, 1.7, 2.15, 0.8], [12.6, 0.06, 2.55, 0.03]]; hull(s, st, WHITE, TEAK, NAVY); strake(s, st, 0.08, 0.09, NAVY);
  s.block([-10, -2.75, 4.6, -2.75, 7, -1.7, 7, 1.7, 4.6, 2.75, -10, 2.75], 1.45, 4.0, () => WHITE, null); panes(s, -9.7, 4.4, 8, 2.775, 2.05, 1.45, 0.92, LIT); for (const w of [-1, 1]) s.quad([4.75, 2.05, 2.7 * w], [6.9, 2.05, 1.76 * w], [6.9, 3.5, 1.76 * w], [4.75, 3.5, 2.7 * w], LIT); across(s, 7.03, 1.6, 2.05, 1.45, LIT); across(s, -10.03, 1.0, 1.55, 2.1, LIT);
  s.block([-11.2, -2.95, 4.8, -2.95, 7.4, -1.9, 7.4, 1.9, 4.8, 2.95, -11.2, 2.95], 4.0, 4.18, () => WHITE, TEAK); rail(s, [2.2, -2.85, -11.1, -2.85, -11.1, 2.85, 2.2, 2.85], 4.18, 1.05, 1.6, WHITE, false); s.block([2.6, -1.9, 5.0, -1.9, 6.1, -1.1, 6.1, 1.1, 5.0, 1.9, 2.6, 1.9], 4.18, 5.2, () => WHITE, null); s.block([2.62, -1.85, 4.9, -1.85, 5.8, -1.05, 5.8, 1.05, 4.9, 1.85, 2.62, 1.85], 5.2, 6.15, () => DIM, null); s.block([-3.4, -2.7, 5.2, -2.7, 6.5, -1.3, 6.5, 1.3, 5.2, 2.7, -3.4, 2.7], 6.15, 6.3, () => WHITE, paint(0.5, 0.5, 0.49));
  for (const x of [-3.2, -0.4, 2.4]) for (const w of [-1, 1]) s.bar([x, 4.18, 2.6 * w], [x, 6.15, 2.6 * w], 0.05, WHITE, 5); for (let i = 0; i < 5; i++) for (const w of [-1, 1]) { const x = -10 + i * 2.2; s.box(x, 1.45 * w, 4.6, 0.42, 1.7, 0.06, TEAK).box(x - 0.2, 1.45 * w, 4.62, 0.06, 1.7, 0.45, TEAK); for (const o of [-0.45, 0.4]) if (r() < 0.75) folk(s, x + 0.02, 4.2, 1.45 * w + o, 0, r, true); }
  s.bar([1.2, 6.3, 0], [1.2, 10.2, 0], 0.05, WHITE, 5); s.box(1.2, 0, 8.6, 0.18, 1.2, 0.14, GREY); for (let i = 0; i < 14; i++) { const t = i / 13; s.box(1.2 - 12.2 * t, 0, 9.9 - 4.2 * t - 1.6 * Math.sin(Math.PI * t), 0.09, 0.09, 0.09, TUBE); } folk(s, -11.6, 1.5, -1.2, 2.5, r); folk(s, 8.4, 1.95, 0.3, 0.2, r); return s;
}
export function tourFolk(): Shell { const s = new Shell(), r = rng(23); for (let i = 0; i < 11; i++) { const w = r() < 0.5 ? -1 : 1; folk(s, -10 + 11 * r(), 4.18, 2.6 * w, (w * Math.PI) / 2 + (r() - 0.5) * 1.4, r); } return s; }
export function tourFar(): Shell { const s = new Shell(); hull(s, [[-12.4, 2.7, 1.5, 2.3], [0, 3.2, 1.5, 2.9], [12.6, 0.06, 2.55, 0.03]], WHITE, TEAK, NAVY); s.box(-1.5, 0, 1.45, 17, 5.5, 0.6, WHITE, null).box(-1.5, 0, 2.05, 16.9, 5.4, 1.45, LIT, null).box(-1.9, 0, 3.5, 18.4, 5.9, 0.68, WHITE, TEAK).box(4.2, 0, 4.18, 3.4, 3.6, 2.0, DIM, null).box(1.4, 0, 6.15, 9.6, 5.2, 0.16, WHITE); s.box(-6, 0, 4.4, 9, 4.6, 0.8, paint(0.16, 0.15, 0.15)); s.bar([1.2, 6.3, 0], [1.2, 10.2, 0], 0.07, WHITE, 3); return s; }

/** Water taxi: eight seats and a yellow roof. */
export function taxi(): Shell {
  const s = new Shell(), r = rng(3), st: Station[] = [[-4.5, 1.3, 0.95, 1.1], [-2, 1.42, 0.95, 1.25], [1.5, 1.35, 1.05, 1.0], [3.6, 0.75, 1.25, 0.35], [4.7, 0.05, 1.42, 0.02]]; hull(s, st, YELLOW, GREY, BLACK); strake(s, st, 0.04, 0.07, BLACK); s.box(-4.75, 0, 0.45, 0.5, 0.9, 1.15, BLACK);
  s.block([-3.6, -1.28, 1.5, -1.28, 2.3, -0.7, 2.3, 0.7, 1.5, 1.28, -3.6, 1.28], 2.72, 2.84, () => YELLOW, YELLOW); for (const x of [-3.4, -1.0, 1.4]) for (const w of [-1, 1]) s.bar([x, 0.95, 1.2 * w], [x, 2.75, 1.2 * w], 0.03, STEEL); s.quad([2.6, 1.15, -0.95], [2.6, 1.15, 0.95], [2.0, 1.95, 0.85], [2.0, 1.95, -0.85], DIM); s.box(1.6, 0.4, 0.92, 0.5, 0.8, 0.75, WHITE);
  for (let i = 0; i < 4; i++) for (const w of [-1, 1]) { const x = -3.1 + i * 1.05; s.box(x, 0.72 * w, 1.1, 0.42, 0.85, 0.08, TEAK); if (r() < 0.72) folk(s, x, 0.72, 0.72 * w, 0, r, true); } folk(s, 1.0, 0.92, 0.4, 0, r); return s;
}

/** Curved cloth between a luff (the edge it swings about) and a leech; `deep` = how full it is cut, `twist` = how far its top falls off. */
function sail(s: Shell, luff: (v: number) => V3, chord: (v: number) => number, drop: (v: number) => number, deep: number, twist: number, nu: number, nv: number, k: Skin): void {
  s.patch((u, v) => { const [x, y, z] = luff(v), c = Math.max(0.05, chord(v)); return [x - c * u, y + drop(v) * u, z + c * (deep * 4 * u * (1 - u) * (1.25 - 0.55 * u) + twist * v * u)]; }, nu, nv, k);
}
const swing = (x: number, lean = 0, share = 1): Skin => [M.Sail, x, lean, share], spar = (x: number, share = 1): Skin => [M.Spar, x, 0, share];
/** Keelboat of eight and a half metres with both sails up, three people sitting to windward. */
export function yacht(far = false): Shell {
  const s = new Shell(), r = rng(12), n = far ? 2 : 7, m = far ? 2 : 9; hull(s, far ? [[-4.1, 0.95, 0.95, 0.8], [0.5, 1.35, 0.95, 1.1], [4.4, 0.04, 1.22, 0.02]] : [[-4.1, 0.95, 0.95, 0.7], [-2, 1.3, 0.9, 1.05], [0.5, 1.35, 0.95, 1.1], [2.8, 0.85, 1.05, 0.6], [4.4, 0.04, 1.22, 0.02]], WHITE, paint(0.46, 0.43, 0.37), OWN);
  s.bar([0.9, 0.9, 0], [0.9, 12.2, 0], far ? 0.09 : 0.065, STEEL, far ? 3 : 6); sail(s, (v) => [0.86, 2.35 + 9.5 * v, 0], (v) => 3.55 * (1 - v) ** 0.86 + 0.12, (v) => -0.25 * (1 - v), 0.1, 0.32, n, m, swing(0.9)); sail(s, (v) => [4.22 - 3.1 * v, 1.35 + 9.0 * v, 0], (v) => 3.5 * (1 - v) + 0.06, (v) => 0.55 * (1 - v), 0.12, 0.22, n, m, swing(4.7, 0.3444, 0.72));
  if (far) { s.box(-1.6, 0, 0.9, 1.4, 1.1, 0.7, COATS[1]!); return s; }
  s.block([-0.9, -0.72, 2.3, -0.5, 2.3, 0.5, -0.9, 0.72], 0.85, 1.42, () => paint(0, 0, 0, M.Pane), WHITE); s.bar([0.9, 2.2, 0], [-2.8, 2.05, 0], 0.06, spar(0.9), 6); s.bar([0.9, 6.9, -0.85], [0.9, 6.9, 0.85], 0.03, STEEL); s.bar([-4.0, 1.0, 0], [0.9, 12.1, 0], 0.015, STEEL, 3); for (const q of [-1, 1]) { s.bar([0.8, 0.95, 1.25 * q], [0.9, 6.9, 0.85 * q], 0.015, STEEL, 3); s.bar([0.9, 6.9, 0.85 * q], [0.9, 11.6, 0], 0.013, STEEL, 3); }
  rail(s, [2.6, -0.85, 4.25, -0.2, 4.25, 0.2, 2.6, 0.85], 1.05, 0.55, 1.2, STEEL, false, 1); rail(s, [-3.2, -1.0, -4.05, -0.85, -4.05, 0.85, -3.2, 1.0], 0.95, 0.6, 1.2, STEEL, false, 1); s.bar([-3.3, 0.9, 0], [-3.3, 1.7, 0], 0.05, STEEL); s.bar([-3.3, 1.62, -0.4], [-3.3, 1.62, 0.4], 0.03, BLACK); folk(s, -3.0, 0.86, -0.75, 0.5, r, true); folk(s, -2.1, 0.86, -0.85, 1.4, r, true); folk(s, -1.4, 0.86, -0.85, 1.6, r, true); return s;
}

/** Three-masted gaff schooner under full sail, a visitor among all the plastic. */
export function schooner(far = false): Shell {
  const s = new Shell(), r = rng(1812), n = far ? 2 : 8, m = far ? 2 : 8, st: Station[] = far ? [[-19.5, 1.9, 2.9, 1.0], [0, 3.7, 1.9, 3.3], [19.5, 0.12, 3.4, 0.05]] : [[-19.5, 1.9, 2.9, 0.8], [-16, 2.9, 2.4, 2.3], [-8, 3.55, 1.95, 3.1], [2, 3.7, 1.9, 3.3], [10, 3.1, 2.25, 2.3], [16, 1.6, 2.85, 0.7], [19.5, 0.12, 3.4, 0.05]]; hull(s, st, WHITE, TEAK, GREEN);
  const rakes = [[10.2, 24.5, 7.4], [-1.2, 25.5, 8.6], [-12.4, 24, 9.4]] as const; s.bar([18, 3.2, 0], [27, 5.4, 0], 0.22, paint(0.22, 0.13, 0.06, M.Gloss), far ? 3 : 7);
  for (const [x, h, foot] of rakes) {
    const base = 3.9, thr = base + (h - base) * 0.62, peak = foot * 0.74, up = 4.6; s.bar([x, 1.5, 0], [x, h, 0], 0.2, paint(0.42, 0.27, 0.12, M.Gloss), far ? 3 : 7);
    s.patch((u, v) => { const c = foot * (1 - v) + peak * v; return [x - 0.25 - c * u, base + (thr - base) * v + up * v * u, c * (0.1 * 4 * u * (1 - u) + 0.2 * v * u)]; }, n, m, swing(x)); // the gaff carries the upper edge out and up
    s.patch((u, v) => { const lo: V3 = [x - 0.25 - peak * u, thr + 0.35 + up * u, 0.2 * peak * u], hi: V3 = [x - 0.25 - 0.4 * u, h - 0.7, 0]; return [lo[0] + (hi[0] - lo[0]) * v, lo[1] + (hi[1] - lo[1]) * v, lo[2] + (hi[2] - lo[2]) * v + 0.5 * Math.sin(Math.PI * u) * Math.sin(Math.PI * v)]; }, far ? 1 : 5, far ? 1 : 5, swing(x));
    if (far) continue; s.bar([x, base - 0.25, 0], [x - foot - 0.6, base - 0.35, 0], 0.13, spar(x), 6); s.bar([x, thr + 0.1, 0], [x - peak - 0.3, thr + up + 0.15, 0.2 * peak], 0.1, spar(x), 6); for (const q of [-1, 1]) for (const d of [-1.4, 0, 1.4]) s.bar([x + d - 0.6, 2.2, 3.3 * q * (Math.abs(x) > 11 ? 0.85 : 1)], [x, h * 0.86, 0], 0.03, BLACK, 3);
  }
  for (const [a, y0, top, foot, h] of [[26.4, 5.4, 22.5, 6.6, 1.0], [22.8, 4.6, 19.5, 6.2, 1.2], [18.8, 3.9, 16.5, 5.8, 1.2]] as const) { const lean = (a - 10.3) / (top - y0); sail(s, (v) => [a - lean * (top - y0) * 0.92 * v, y0 + (top - y0) * 0.92 * v, 0], (v) => foot * (1 - v) + 0.08, (v) => h * (1 - v), 0.13, 0.22, far ? 2 : 6, m, swing(a + lean * y0, lean, 0.7)); if (!far) s.bar([a, y0, 0], [10.2, top, 0], 0.025, BLACK, 3); }
  if (far) return s; strake(s, st, -0.35, 0.09, paint(0.3, 0.18, 0.08, M.Gloss)); s.box(-6.5, 0, 2.0, 5, 2.4, 1.3, WHITE, TEAK).box(4.5, 0, 2.0, 4.2, 2.2, 1.2, WHITE, TEAK).box(-16, 0, 2.5, 2.2, 1.8, 1.1, WHITE, TEAK); panes(s, -8.6, -4.4, 4, 1.22, 2.45, 0.5, 0.5, LIT); for (let i = 0; i < 16; i++) { const x = -17 + 31 * r(), w = r() < 0.5 ? -1 : 1; folk(s, x, x > 9 ? 2.5 : x < -13 ? 2.6 : 2.05, (x > 9 ? 1.4 : 2.7) * w, r() * 6.28, r); } return s;
}
