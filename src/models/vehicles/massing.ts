/**
 * Plain massing in the right size and colours for the three ids the simulation never sends; the harbour draws its own boats
 * and aircraft (src/render/water). One mesh serves all levels.
 */
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import { VM } from './kit/mats.ts';
import { pod } from './kit/parts.ts';

/** Convex side profile (z, y), counter-clockwise with z to the right, swept across the width. */
function prism(g: Geo, prof: V2[], hx: number): void {
  const n = prof.length, P = (i: number, s: number): V3 => [hx * s, prof[i % n]![1], prof[i % n]![0]];
  for (let i = 0; i < n; i++) g.quad(P(i, -1), P(i, 1), P(i + 1, 1), P(i + 1, -1));
  for (let i = 1; i + 1 < n; i++) { g.face3(P(0, 1), P(i + 1, 1), P(i, 1)); g.face3(P(0, -1), P(i, -1), P(i + 1, -1)); }
}
/** Pointed at both ends, listed counter-clockwise seen from above. */
const lens = (L: number, W: number, k: number, blunt = 0): number[] => {
  const right = Array.from({ length: k + 1 }, (_, i): V2 => { const t = (i / k) * 2 - 1; return [(W / 2) * (blunt + (1 - blunt) * Math.pow(1 - Math.abs(t) ** 3.2, 0.7)), (t * L) / 2]; });
  return [...right.map(([x, z]): V2 => [x, -z]), ...right.map(([x, z]): V2 => [-x, z])].flat();
};
export function ferryMassing(): Geo {
  const g = new Geo();
  g.use(VM.white).extrude(lens(38, 9, 10, 0.25), 0, 2.2, { topMat: VM.silver });
  g.use(VM.red).extrude(lens(38.2, 9.2, 10, 0.25), 1.75, 2.0, { bottom: true });
  g.use(VM.white).box(0, 3.4, 0, 7.4, 2.4, 25, 'y').box(0, 4.68, 0, 8.4, 0.16, 29).box(0, 5.8, 0, 5.4, 2.1, 9, 'y').box(0, 6.93, 0, 6, 0.16, 10.4);
  g.use(VM.glass); for (const s of [1, -1]) g.box(s * 3.71, 3.6, 0, 0.04, 0.95, 23, s > 0 ? 'x' : 'X').box(s * 2.71, 6.0, 0, 0.04, 0.9, 8.2, s > 0 ? 'x' : 'X').box(0, 6.0, s * 4.51, 4.6, 0.9, 0.04, s > 0 ? 'z' : 'Z');
  g.use(VM.red).cylinder([0, 7, 0], [0, 8.9, 0], 0.7, 0.62, 10, 'top');
  g.use(VM.head).box(0, 7.4, -4.6, 0.3, 0.3, 0.3).use(VM.tail).box(0, 7.4, 4.6, 0.3, 0.3, 0.3);
  return g;
}
export function sailboatMassing(): Geo {
  const g = new Geo();
  g.use(VM.white).extrude(lens(9, 2.9, 8, 0.12), 0, 0.95, { topMat: VM.silver }).bevelBox(0, 1.15, -0.4, 1.5, 0.5, 3, 0.15);
  g.use(VM.navy).extrude(lens(9.04, 2.94, 8, 0.12), 0.72, 0.84);
  g.use(VM.steel).tube([[0, 0.95, -0.9], [0, 12, -0.9]], 0.06, 6).tube([[0, 1.7, -0.9], [0, 1.65, 3.1]], 0.05, 6);
  const sail = (a: V3, b: V3, c: V3) => g.use(VM.white).face3(a, b, c).face3(a, c, b);
  sail([0, 1.8, -0.8], [0.35, 1.8, 3.0], [0, 11.6, -0.85]); sail([0, 1.1, -4.3], [0.45, 1.5, -0.6], [0, 10.4, -1.0]);
  return g;
}
export function airlinerMassing(): Geo {
  const g = new Geo(), y = 2.7, ring = (z: number, r: number, dy = 0) => ({ c: [0, y + dy, z] as V3, r: [r, r] as V2, a: [1, 0, 0] as V3, b: [0, 1, 0] as V3 });
  g.use(VM.white); pod(g, [ring(-16.4, 0.01, -0.35), ring(-15.9, 0.55, -0.3), ring(-14.6, 1.1, -0.1), ring(-12.8, 1.35), ring(8, 1.35), ring(13, 0.8, 0.45), ring(16.2, 0.18, 0.85), ring(16.4, 0.01, 0.85)], 12);
  g.box(0, y + 1.4, 0.4, 28.4, 0.24, 2.3);
  for (const s of [1, -1]) { const n = new Geo().use(VM.white); pod(n, [{ c: [0, 0, -3.2], r: [0.2, 0.2] }, { c: [0, 0, -2.6], r: [0.5, 0.55] }, { c: [0, 0, 1.6], r: [0.5, 0.6] }, { c: [0, 0.1, 4], r: [0.1, 0.15] }], 8); n.use(VM.gap); for (let i = 0; i < 6; i++) n.append(new Geo().use(VM.gap).box(0, 1.1, -3.1, 0.24, 1.9, 0.05), m4.rotZ((i * Math.PI) / 3)); g.append(n, m4.translate(s * 4.2, y + 1.15, 0)); g.use(VM.rubber).cylinder([s * 4.35, 0.5, 1], [s * 4.05, 0.5, 1], 0.5, 0.5, 10).box(s * 4.2, 1.9, 1, 0.2, 2.4, 0.2, 'yY'); }
  g.use(VM.rubber).cylinder([0.15, 0.32, -12], [-0.15, 0.32, -12], 0.32, 0.32, 8).box(0, 1.1, -12, 0.16, 1.2, 0.16, 'yY');
  g.use(VM.navy); prism(g, [[11.2, 3.9], [16.6, 3.9], [17, 8.1], [14.6, 8.1]], 0.14); g.box(0, 8.1, 15.8, 8.6, 0.18, 1.7);
  g.use(VM.glass).quad([0.75, 3.05, -15.35], [-0.75, 3.05, -15.35], [-0.7, 3.62, -14.4], [0.7, 3.62, -14.4]);
  g.use(VM.head).box(0, 1.55, -12.1, 0.3, 0.2, 0.05, 'Z').use(VM.tail).box(0, 3.55, 16.4, 0.16, 0.16, 0.1);
  return g.transformed(m4.translate(0, 0, -0.3));
}
