/**
 * Lake Devo on Devonian Square (Richard Strong, 1978): a pond one can wade through in summer and skate on in winter, among boulders of granite from
 * Muskoka. Outline of the water after OpenStreetMap; the boulders stand where photographs show them, their shapes are our own (docs/credits/landmarks.md).
 */
import { Geo, rng, v3, type V2, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';
import { clean, lookFrom } from './kit.ts';
import { site } from './tmu-kit.ts';
import type { LandmarkDef } from './types.ts';

const OX = 433, OZ = -1091, { P } = site(OX, OZ);
/** Edge of the water, the same ring as in streets.json. */
export const POND: readonly number[] = [435.7, -1109.36, 431.49, -1109.28, 427.77, -1108.14, 422.96, -1105.3, 419.53, -1102.17, 416.99, -1096.3, 416.14, -1090.47, 416.97, -1084.59, 419.02, -1079.37, 424.03, -1074.83, 428.43, -1074.83, 428.43, -1075.82, 440.73, -1075.8, 440.73, -1074.22, 441.46, -1074.22, 441.46, -1073.43, 445.51, -1075.02, 448.55, -1077.26, 450.27, -1081.13, 451.08, -1087.19, 451.4, -1092.04, 450.21, -1098.59, 448.98, -1101.66, 446.89, -1104.09, 444.25, -1106.57, 441.9, -1108.17, 438.89, -1109.07];
const STONE = [[0.4, 0.35, 0.3], [0.45, 0.39, 0.34], [0.35, 0.325, 0.3]].map((color, i) => defineMaterial(`lm.pond.granite.${i}`, { color: color as [number, number, number], rough: 0.9, tex: 'rock' })), RIM = defineMaterial('lm.pond.rim', { color: [0.5, 0.49, 0.465], rough: 0.88, tex: 'concrete' });

/** Where, how large (long, high, deep), how turned. Nearest to the camera first: north-west corner, west ledges, south, south-east, along the gallery. */
const ROCKS: readonly [x: number, z: number, w: number, h: number, d: number, yaw: number][] = [
  [428.8, -1110.6, 3.6, 2.8, 2.7, 0.4], [433, -1111.4, 2.3, 1.5, 1.8, 1.2], [414.4, -1099.6, 4, 1.05, 2.5, 1.25], [415.6, -1095, 3.2, 0.9, 2.3, 0.2], [414.3, -1087.6, 3, 1.2, 2, 0.9], [417.4, -1078.6, 2.6, 1.3, 2, 1.1],
  [420.2, -1074.2, 4.9, 2.6, 3.2, -0.2], [425.4, -1076.4, 2.9, 1.8, 2.1, 0.3], [429.4, -1077, 3.6, 2.1, 2.3, 0.15], [433.3, -1077.4, 2.5, 1.7, 2, -0.4], [436.7, -1077.6, 2, 3, 1.6, 0.2], [440.3, -1077.8, 3.5, 2.6, 2.5, 0.5], [443.9, -1076.4, 3.1, 3, 2.6, -0.3], [447.6, -1077.4, 2.7, 1.8, 2.1, 0.8],
  [449.8, -1081.4, 2.9, 1.6, 2.2, 1.4], [451, -1086.6, 2.5, 1.25, 1.9, 1.6], [450.9, -1093.6, 3.2, 1.5, 2.1, 1.5], [449.6, -1100.4, 2.6, 1.4, 2, 2], [447, -1105.6, 3.4, 2, 2.4, 0.7], [442, -1110, 2.4, 1.3, 1.8, 0.2], [423.4, -1080.4, 2, 1, 1.5, 0.9], [444.4, -1081.6, 1.9, 1.1, 1.5, 0.1], [438.6, -1080.6, 1.4, 0.7, 1.1, 0.7],
];

/** Boulder: the soft smallest of a dozen planes round its middle gives flat sides with worn edges. */
function boulder(g: Geo, hi: boolean, [x, z, w, h, d, yaw]: (typeof ROCKS)[number], seed: number): void {
  const r = rng(seed), K = 26, planes: [V3, number][] = Array.from({ length: 11 }, (_, i) => { const a = (i / 7) * 6.283 + r() * 0.75, up = i < 7 ? r() * 0.42 - 0.12 : 0.7 + r() * 0.9, n = v3.norm([Math.cos(a), up, Math.sin(a)]); return [n, 0.72 + r() * 0.3]; }); planes.push([v3.norm([r() * 0.4 - 0.2, 1, r() * 0.4 - 0.2]), 0.8]);
  const nu = hi ? 24 : 8, nv = hi ? 10 : 4, c = Math.cos(yaw), s = Math.sin(yaw), sx = w / 2, sy = h, sz = d / 2, p1 = r() * 6, p2 = r() * 6, spots: { o: V3; n: V3 }[] = [];
  for (let j = 0; j <= nv; j++) for (let i = 0; i <= nu; i++) {
    const a = (i / nu) * 2 * Math.PI, e = -0.14 + (j / nv) * (Math.PI / 2 + 0.14), q: V3 = [Math.cos(a) * Math.cos(e), Math.sin(e), Math.sin(a) * Math.cos(e)]; let sum = 0; let grad: V3 = [0, 0, 0];
    for (const [n, l] of planes) { const t = v3.dot(q, n) / l; if (t <= 0) continue; const k = Math.pow(t, K - 1); sum += k * t; grad = v3.add(grad, v3.scale(n, k / l)); }
    const rough = 1 + 0.018 * Math.sin(a * 7 + e * 9 + p1) + 0.014 * Math.sin(a * 13 - e * 17 + p2), l = rough / Math.pow(sum, 1 / K), o: V3 = [q[0] * l * sx, q[1] * l * sy, q[2] * l * sz], n = v3.norm([grad[0] / sx, grad[1] / sy, grad[2] / sz]);
    spots.push({ o, n });
  }
  // the grain of the stone is laid on from the side that a piece of the surface looks to, so that it is stretched nowhere; where two of them meet, corners are there twice
  const made = new Map<number, number>(), corner = (k: number, side: 0 | 1 | 2): number => {
    const key = k * 3 + side, was = made.get(key); if (was !== undefined) return was; const { o, n } = spots[k]!, at = g.vertexCount; made.set(key, at);
    g.v(P(x + c * o[0] + s * o[2], 0.12 + o[1], z - s * o[0] + c * o[2]), [c * n[0] + s * n[2], n[1], -s * n[0] + c * n[2]], (side === 0 ? o[2] + 3.1 : o[0]) * 0.8, (side === 1 ? o[2] : o[1] + 1.7 * side) * 0.8); return at;
  };
  const piece = (...k: [number, number, number]): void => { const m = [0, 1, 2].map((e) => Math.abs(k.reduce((sum, q) => sum + spots[q]!.n[e]!, 0))), side = m[1]! > m[0]! && m[1]! > m[2]! ? 1 : m[0]! > m[2]! ? 0 : 2; g.tri(corner(k[0], side), corner(k[1], side), corner(k[2], side)); };
  for (let j = 0; j < nv; j++) for (let i = 0; i < nu; i++) { const a = j * (nu + 1) + i, b = a + 1, u = a + nu + 1, v = u + 1; piece(a, u, v); piece(a, v, b); }
}

/** Ring round the pond, moved out by t metres. */
export function pondEdge(t: number): V2[] {
  const n = POND.length / 2, at = (i: number): V2 => [POND[((i + n) % n) * 2]!, POND[((i + n) % n) * 2 + 1]!]; let area = 0; for (let i = 0; i < n; i++) { const a = at(i), b = at(i + 1); area += a[0] * b[1] - b[0] * a[1]; } const way = area > 0 ? 1 : -1;
  return Array.from({ length: n }, (_, i): V2 => { const a = at(i - 1), b = at(i), c = at(i + 1), u = Math.hypot(b[0] - a[0], b[1] - a[1]), v = Math.hypot(c[0] - b[0], c[1] - b[1]), n1: V2 = [((b[1] - a[1]) / u) * way, (-(b[0] - a[0]) / u) * way], n2: V2 = [((c[1] - b[1]) / v) * way, (-(c[0] - b[0]) / v) * way], m: V2 = [n1[0] + n2[0], n1[1] + n2[1]], k = Math.max(0.35, (m[0] * m[0] + m[1] * m[1]) / 2); return [b[0] + (m[0] / k) * t, b[1] + (m[1] / k) * t]; });
}

function build(hi: boolean): Geo {
  const g = new Geo(), top = 0.24, inner = pondEdge(-0.06), outer = pondEdge(0.62), n = inner.length; g.use(RIM);
  const face = (a: V3, b: V3, c: V3, d: V3, up: V3): void => { const m = v3.cross(v3.sub(b, a), v3.sub(c, a)); if (v3.dot(m, up) > 0) g.quad(a, b, c, d); else g.quad(d, c, b, a); };
  for (let i = 0; i < n; i++) { const j = (i + 1) % n, a = inner[i]!, b = inner[j]!, c = outer[j]!, d = outer[i]!; face(P(a[0], top, a[1]), P(b[0], top, b[1]), P(c[0], top, c[1]), P(d[0], top, d[1]), [0, 1, 0]); face(P(a[0], 0.1, a[1]), P(b[0], 0.1, b[1]), P(b[0], top, b[1]), P(a[0], top, a[1]), [a[0] - d[0], 0, a[1] - d[1]]); face(P(d[0], 0.1, d[1]), P(c[0], 0.1, c[1]), P(c[0], top, c[1]), P(d[0], top, d[1]), [d[0] - a[0], 0, d[1] - a[1]]); }
  ROCKS.forEach((q, i) => { g.use(STONE[i % 3]!); boulder(g, hi, q, 700 + i * 31); }); return clean(g);
}

export const tmuPond: LandmarkDef = {
  id: 'tmu-pond', name: 'Lake Devo', blurb: 'Pond between boulders in the middle of the campus, on Devonian Square. In winter it is a skating rink.', x: OX, z: OZ, yaw: 0, clear: [], view: lookFrom(420, -1106.5, 446, -1078),
  build: () => ({ geo: build(true), far: build(false), solid: ROCKS.map(([x, z, w, , d, yaw]) => { const c = Math.cos(yaw), s = Math.sin(yaw); return Array.from({ length: 8 }, (_, i) => { const a = -(i / 8) * 6.283, p = Math.cos(a) * w * 0.44, q = Math.sin(a) * d * 0.44; return [x + c * p + s * q, z - s * p + c * q]; }).flat(); }) }),
};
