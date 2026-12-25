/**
 * Bicycle helmets for the riders of the crowd, in the colour of the instance tint: a light commuter shell with slots from front to back, the same with a peak, and a
 * closed round one with a few holes, on some of which there are stickers. They all have the same shape on the inside.
 * The origin belongs where the grip `helmet` of a person in people.json puts it: in the middle of the head, a good 4 cm above the eyes; -Z is the front.
 */
import { Geo, v3, type V3 } from '../../core/geo.ts';
import { defineMaterial } from '../../core/materials.ts';

const shell = defineMaterial('helmet.shell', { color: [1, 1, 1], rough: 0.28, tint: true });
/** Slots and lining: a rough metal has no sheen that would turn it grey in the sun. */
const dark = defineMaterial('helmet.dark', { color: [0.02, 0.02, 0.023], rough: 0.95, metal: 1, noSnow: true });
const STICKERS = ([['white', [0.82, 0.82, 0.8]], ['yellow', [0.86, 0.58, 0.05]], ['red', [0.62, 0.05, 0.04]], ['blue', [0.05, 0.3, 0.6]]] as const).map(([n, color]) => defineMaterial(`helmet.sticker.${n}`, { color: [...color], rough: 0.42, noSnow: true }));
const strap = defineMaterial('helmet.strap', { color: [0.06, 0.06, 0.065], rough: 0.9, noSnow: true });

/** Half width, half length, height above the origin, and how full the curves are (2 = an ellipsoid). */
const W = 0.106, L = 0.138, H = 0.128, E = 2.3;
/** Height of the rim: above the eyebrows in front, over the ears at the sides, down to the neck behind. `z` is the direction, -1 = front. */
const rim = (z: number): number => -0.012 + (z < 0 ? 0.024 : -0.02) * z * z;
/** Point of the shell, `a` radians round from the front towards +X, `r` from the crown (0) to the rim (1). */
const dome = (a: number, r: number): V3 => {
  const x = Math.sin(a), z = -Math.cos(a), up = ((1 - r) * Math.PI) / 2, out = Math.cos(up) ** (2 / E) / (Math.abs(x / W) ** E + Math.abs(z / L) ** E) ** (1 / E), y = rim(z);
  return [x * out, y + (H - y) * Math.sin(up) ** (2 / E), z * out];
};
/** How far out a point of head or hair lies: 1 = in the skin of the shell, less = covered. Points below the rim do not count. */
export const helmetFill = (p: V3): number => {
  const f = Math.hypot(p[0], p[2]) || 1, y = rim(p[2] / f); if (p[1] < y) return 0;
  return (Math.abs(p[0] / W) ** E + Math.abs(p[2] / L) ** E + ((p[1] - y) / (H - y)) ** E) ** (1 / E);
};

/** `half` lists the lines from front to back, `rows` those across, from the rim (1) to the middle (0); `grow` makes up for what flat faces cut off. */
function build(half: number[], rows: number[], slot: (i: number, j: number) => boolean, grow = 1, straps = false): Geo {
  const line = (h: number[]) => [...h.map((v) => -v), ...h.filter((v) => v).reverse()], S = line(half), T = line(rows);
  const g = new Geo(), n = S.length - 1, m = T.length - 1, made = new Map<string, number>();
  // a square grid bent onto the round shell: its lines meet the rim in front and behind instead of a point on top
  const polar = (i: number, j: number): [number, number] => { const s = S[i]!, t = T[j]!, x = s * Math.sqrt(1 - (t * t) / 2), z = t * Math.sqrt(1 - (s * s) / 2); return [Math.atan2(x, -z), Math.min(1, Math.hypot(x, z))]; };
  const at = (i: number, j: number): V3 => { const [x, y, z] = dome(...polar(i, j)); return [x * grow, y > 0 ? y * grow : y, z * grow]; };
  const vertex = (i: number, j: number, mat: number): number => {
    const key = `${i},${j},${mat}`, had = made.get(key); if (had !== undefined) return had;
    const [a, r] = polar(i, j), e = 0.01, k = Math.min(r, 1 - e), nn = r < 1e-6 ? ([0, 1, 0] as V3) : v3.norm(v3.cross(v3.sub(dome(a, k + e), dome(a, Math.max(0, k - e))), v3.sub(dome(a - e, r), dome(a + e, r))));
    const v = g.use(mat).v(at(i, j), nn, i, j); made.set(key, v); return v;
  };
  for (let j = 0; j < m; j++) for (let i = 0; i < n; i++) {
    const mat = slot(i, j) ? dark : shell, [a, b, c, d] = [vertex(i, j, mat), vertex(i, j + 1, mat), vertex(i + 1, j + 1, mat), vertex(i + 1, j, mat)];
    // the diagonal runs towards the crown; in the corners the other one would lie flat in the rim
    if (i * 2 + 1 < n === j * 2 + 1 < m) g.tri(a, b, c).tri(a, c, d); else g.tri(a, b, d).tri(b, c, d);
  }
  // the lining closes the shell from below; the head fills its middle
  g.use(dark);
  const down = (a: V3, b: V3, c: V3) => { const v = [a, b, c].map((p) => g.v(p, [0, -1, 0])); g.tri(v[0]!, v[1]!, v[2]!); };
  for (let i = 1; i < n; i++) { down(at(0, 0), at(i, 0), at(i + 1, 0)); down(at(0, m), at(i + 1, m), at(i, m)); }
  for (let j = 0; j < m; j++) { down(at(0, j), at(n, j), at(n, j + 1)); down(at(0, j), at(n, j + 1), at(0, j + 1)); }
  if (straps) { g.use(strap); for (const s of [1, -1]) { const p: V3[] = [[0.082, -0.005, -0.018], [0.0745, -0.06, -0.018], [0.062, -0.112, -0.028], [0, -0.152, -0.05]], w = 0.0055; for (let i = 0; i < 3; i++) { const [a, b] = [p[i]!, p[i + 1]!].map(([x, y, z]): V3 => [x * s, y, z]) as [V3, V3]; g.quad2([a[0], a[1], a[2] - w], [a[0], a[1], a[2] + w], [b[0], b[1], b[2] + w], [b[0], b[1], b[2] - w]); } } }
  return g;
}

/** A short peak over the eyes, as thin as a card. */
function peak(g: Geo, n: number): Geo {
  g.use(dark); const at = (k: number, out: number): V3 => { const a = (k / n - 0.5) * 2.1, [x, y, z] = dome(a, 0.98), l = 0.056 * Math.cos(a * 1.35) ** 0.7 * out; return [x + Math.sin(a) * l * 0.35, y + 0.004 - l * 0.22, z - l]; };
  for (let k = 0; k < n; k++) g.quad2(at(k, 0), at(k + 1, 0), at(k + 1, 1), at(k, 1)); return g;
}
/** Round ones, a few centimetres wide: direction from the front towards +X, distance from the crown (0) to the rim (1), radius, colour. */
const STUCK: [a: number, r: number, size: number, colour: number][] = [[1.15, 0.72, 0.021, 1], [1.72, 0.62, 0.016, 0], [2.5, 0.7, 0.023, 3], [-1.35, 0.68, 0.024, 2], [-2.1, 0.6, 0.017, 1], [-2.75, 0.74, 0.02, 0]];
function stickers(g: Geo, n: number): Geo {
  for (const [a, r, size, colour] of STUCK) {
    g.use(STICKERS[colour]!); const c = dome(a, r), e = 0.01, up = v3.norm(v3.cross(v3.sub(dome(a, r + e), dome(a, r - e)), v3.sub(dome(a - e, r), dome(a + e, r)))), u = v3.norm(v3.cross([0, 1, 0], up)), w = v3.cross(up, u);
    const on = (x: number, y: number): V3 => { const p = v3.add(c, v3.add(v3.scale(u, x * size), v3.scale(w, y * size))), y0 = rim(p[2] / (Math.hypot(p[0], p[2]) || 1)), f = helmetFill(p) / 1.012; return [p[0] / f, y0 + (p[1] - y0) / f, p[2] / f]; };
    const mid = g.v(on(0, 0), up), ring = Array.from({ length: n }, (_, k) => g.v(on(Math.cos((k / n) * 2 * Math.PI), Math.sin((k / n) * 2 * Math.PI)), up)); for (let k = 0; k < n; k++) g.tri(mid, ring[k]!, ring[(k + 1) % n]!);
  } return g;
}

/** Four kinds with three levels each. Draw one with the matrix of the head bone (`sockets.head`) times the grip `helmet`; the tint is the colour of the shell. */
export const helmetModels = (): Geo[][] => {
  const slotted = (): Geo[] => [
    build([1, 0.84, 0.66, 0.46, 0.28, 0.09], [1, 0.86, 0.6, 0.3, 0], (i, j) => i > 1 && i < 9 && i % 2 === 0 && j > 0 && j < 7 && j !== 3, 1, true),
    build([1, 0.6, 0.36, 0], [1, 0.75, 0.38, 0], (i, j) => (i === 1 || i === 4) && j > 0 && j < 5, 1.015),
    build([1, 0.5, 0], [1, 0.5, 0], () => false, 1.04),
  ], round = (): Geo[] => [
    build([1, 0.84, 0.66, 0.46, 0.28, 0.09], [1, 0.86, 0.6, 0.3, 0], (i, j) => ((i === 3 || i === 7) && (j === 2 || j === 5)) || (i === 5 && (j === 1 || j === 6)), 1, true),
    build([1, 0.6, 0.36, 0], [1, 0.75, 0.38, 0], () => false, 1.015),
    build([1, 0.5, 0], [1, 0.5, 0], () => false, 1.04),
  ];
  const peaked = slotted(), pasted = round(); peak(peaked[0]!, 8); peak(peaked[1]!, 3); stickers(pasted[0]!, 10); stickers(pasted[1]!, 5); return [slotted(), round(), peaked, pasted];
};
