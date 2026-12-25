/** What the screens of modern.ts show besides the live map: the road with the car on it, music, climate. Everything is flat shapes on a board that looks along its own +Z; a `Box` is left, bottom, right, top on that board, in metres from its middle. */
import { type Geo, m4, type V2 } from '../../core/geo.ts';
import { C, mix, strip } from '../cockpit.ts';
import { arc, area, degrees, dot, M, say, tile } from './modern-kit.ts';

export type Box = readonly [number, number, number, number];
/** What is left of a convex shape inside a box. */
function inside(pts: V2[], [u0, v0, u1, v1]: Box): V2[] {
  for (const [k, edge, way] of [[0, u0, 1], [0, u1, -1], [1, v0, 1], [1, v1, -1]] as const) { const out: V2[] = []; pts.forEach((a, i) => { const b = pts[(i + 1) % pts.length]!, p = (a[k] - edge) * way, q = (b[k] - edge) * way; if (p >= 0) out.push(a); if (p >= 0 !== q >= 0) { const t = p / (p - q); out.push([mix(a[0], b[0], t), mix(a[1], b[1], t)]); } }); pts = out; if (!pts.length) break; }
  return pts;
}
const fill = (g: Geo, m: number[], b: Box, material: number, lift: number): void => area(g, m, [[b[0], b[1]], [b[2], b[1]], [b[2], b[3]], [b[0], b[3]]], material, lift);

/** The part of a board where the live map of navigator.ts lies; the board is dark there. */
export const mapIn = (m: number[], b: Box): { m: number[]; w: number; h: number } => ({ m: m4.mul(m, m4.translate((b[0] + b[2]) / 2, (b[1] + b[3]) / 2, 0)), w: b[2] - b[0], h: b[3] - b[1] });
/** A car from behind, `s` wide, its wheels at v. */
export function rear(g: Geo, m: number[], u: number, v: number, s: number, paint: number, l: number): void {
  const A = (pts: [number, number][], material: number, k: number): void => area(g, m, pts.map(([x, y]): V2 => [u + x * s, v + y * s]), material, l + k * 0.0002);
  for (const x of [-0.38, 0.38]) A([[x - 0.09, 0], [x + 0.09, 0], [x + 0.09, 0.14], [x - 0.09, 0.14]], C.gap, 0); A([[-0.48, 0.08], [0.48, 0.08], [0.5, 0.3], [0.45, 0.42], [-0.45, 0.42], [-0.5, 0.3]], paint, 1); A([[-0.42, 0.4], [0.42, 0.4], [0.3, 0.74], [0.2, 0.77], [-0.2, 0.77], [-0.3, 0.74]], paint, 1); A([[-0.35, 0.44], [0.35, 0.44], [0.26, 0.69], [-0.26, 0.69]], C.gap, 2); for (const x of [-0.38, 0.38]) A([[x - 0.09, 0.28], [x + 0.09, 0.28], [x + 0.09, 0.33], [x - 0.09, 0.33]], C.redline, 2);
}
/** The road ahead as the car sees it: lines that meet, itself, and others. */
export function lane(g: Geo, m: number[], b: Box, l = 0.0008): void {
  const u = (b[0] + b[2]) / 2, w = b[2] - b[0], h = b[3] - b[1], at = (x: number, t: number): V2 => [u + x * w * mix(0.62, 0.11, t), b[1] + h * t]; area(g, m, inside([at(-1.5, 0), at(1.5, 0), at(1.5, 1), at(-1.5, 1)], b), M.card, l);
  for (const x of [-0.5, 0.5]) { const p = inside([at(x - 0.022, 0), at(x + 0.022, 0), at(x + 0.03, 1), at(x - 0.03, 1)], b); area(g, m, p, x < 0 ? C.route : C.lit, l + 0.0002); } for (let i = 0; i < 5; i++) { const t = i / 5, k = t + 0.1; area(g, m, inside([at(-1.44, t), at(-1.4, t), at(-1.39, k), at(-1.44, k)], b), C.street, l + 0.0002); }
  rear(g, m, u, b[1] + h * 0.66, w * 0.13, C.street, l + 0.0004); rear(g, m, u - w * 0.27, b[1] + h * 0.44, w * 0.2, C.street, l + 0.0004); rear(g, m, u, b[1] + h * 0.09, w * 0.36, C.lit, l + 0.0008);
}
/** Three signs: back, pause, on. */
export function keys(g: Geo, m: number[], u: number, v: number, s: number, material: number, l: number): void { for (const x of [-1, 1]) { for (const k of [0, 0.75]) area(g, m, (x > 0 ? [[0, -0.5], [0.75, 0], [0, 0.5]] : [[0, 0.5], [-0.75, 0], [0, -0.5]]).map(([a, b]): V2 => [u + x * 2.3 * s + (a! + x * k - x * 0.4) * s, v + b! * s]), material, l); area(g, m, [[u + x * 0.28 * s - 0.13 * s, v - 0.6 * s], [u + x * 0.28 * s + 0.13 * s, v - 0.6 * s], [u + x * 0.28 * s + 0.13 * s, v + 0.6 * s], [u + x * 0.28 * s - 0.13 * s, v + 0.6 * s]], material, l); } }
/** Music: a cover with two hills and a low sun (never two circles that overlap: that is a trade mark), what it is, how far it has run. */
export function music(g: Geo, m: number[], b: Box, title: string, ground: number, ink: number, a = C.route, c = M.amber, l = 0.0006): void {
  fill(g, m, b, ground, l); const h = b[3] - b[1], w = b[2] - b[0], tall = h > w * 0.9, s = tall ? w * 0.6 : h * 0.72, u = tall ? (b[0] + b[2]) / 2 : b[0] + h * 0.14 + s / 2, v = tall ? b[3] - w * 0.12 - s / 2 : (b[1] + b[3]) / 2; tile(g, m, u, v, s, s, s * 0.06, M.lake, l + 0.0003); const cover: Box = [u - s / 2, v - s / 2, u + s / 2, v + s / 2], O = (pts: V2[], material: number, k: number): void => area(g, m, inside(pts.map(([x, y]): V2 => [u + x * s, v + y * s]), cover), material, l + k);
  dot(g, m, u + s * 0.2, v + s * 0.23, s * 0.1, c, l + 0.0005, 16); O([[-0.7, -0.5], [0.42, -0.5], [-0.16, 0.16]], a, 0.0006); O([[-0.12, -0.5], [0.9, -0.5], [0.34, -0.06]], M.ink, 0.0008); const x = tall ? u : (u + s / 2 + b[2]) / 2, y = tall ? b[1] + (v - s / 2 - b[1]) * 0.7 : v + h * 0.2, W = tall ? w * 0.76 : (b[2] - u - s / 2) * 0.76, k = tall ? w * 0.06 : h * 0.11; say(g, m, title, x, y, Math.min(k, W / (title.length * 0.84)), ink, l + 0.0003); const y1 = y - k * 1.7; tile(g, m, x, y1, W, k * 0.2, k * 0.1, C.street, l + 0.0003); tile(g, m, x - W * 0.3, y1, W * 0.4, k * 0.24, k * 0.12, a, l + 0.0005); keys(g, m, x, y1 - k * 1.7, k * 0.62, ink, l + 0.0003);
}
/** Warm, cold, and how hard it blows. */
export function climate(g: Geo, m: number[], b: Box, ground: number, ink: number, l = 0.0006): void {
  fill(g, m, b, ground, l); const h = b[3] - b[1], w = b[2] - b[0], v = (b[1] + b[3]) / 2, u = (b[0] + b[2]) / 2; for (const x of [-1, 1]) { degrees(g, m, '21', u + x * w * 0.36, v, h * 0.36, ink, l + 0.0003); if (w > h * 5.5) for (const y of [-1, 1]) { const p = u + x * w * 0.36 + y * h * 0.72, q = h * 0.11; area(g, m, y > 0 ? [[p - q + h * 0.1, v - q], [p + q + h * 0.1, v], [p - q + h * 0.1, v + q]] : [[p + q, v + q], [p - q, v], [p + q, v - q]], ink, l + 0.0003); } }
  for (let i = 0; i < 5; i++) tile(g, m, u + (i - 2) * h * 0.24, v - h * 0.02 + i * h * 0.02, h * 0.12, h * (0.2 + i * 0.05), h * 0.03, i < 3 ? C.route : C.street, l + 0.0003);
}
/** Signs in a row, as at the edge of a screen: every one another simple shape. */
export function signs(g: Geo, m: number[], u0: number, v0: number, u1: number, v1: number, n: number, s: number, ink: number, chosen = -1, l = 0.001): void {
  for (let i = 0; i < n; i++) { const t = n > 1 ? i / (n - 1) : 0.5, u = mix(u0, u1, t), v = mix(v0, v1, t), k = i === chosen ? C.route : ink; switch (i % 6) {
    case 0: rear(g, m, u, v - s * 0.36, s, k, l); break; case 1: arc(g, m, u, v, s * 0.28, s * 0.44, 0, 2 * Math.PI, k, l, 16); break; case 2: strip(g, m, u - s * 0.28, v - s * 0.3, u - s * 0.28, v + s * 0.42, s * 0.12, k, l); strip(g, m, u - s * 0.28, v + s * 0.4, u + s * 0.32, v + s * 0.4, s * 0.14, k, l); strip(g, m, u + s * 0.32, v - s * 0.24, u + s * 0.32, v + s * 0.42, s * 0.12, k, l); dot(g, m, u - s * 0.36, v - s * 0.3, s * 0.17, k, l, 10); dot(g, m, u + s * 0.24, v - s * 0.24, s * 0.17, k, l, 10); break;
    case 3: for (const x of [-1, 1]) for (const y of [-1, 1]) tile(g, m, u + x * s * 0.24, v + y * s * 0.24, s * 0.36, s * 0.36, s * 0.08, k, l); break; case 4: area(g, m, [[u, v - s * 0.48], [u + s * 0.3, v + s * 0.12], [u - s * 0.3, v + s * 0.12]], k, l); dot(g, m, u, v + s * 0.16, s * 0.3, k, l); break; default: for (const y of [-1, 0, 1]) tile(g, m, u, v + y * s * 0.3, s * 0.84, s * 0.13, s * 0.05, k, l); } }
}
