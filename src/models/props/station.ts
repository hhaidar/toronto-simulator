/**
 * Bike share station. One object per slot of 0.75 m on its piece of steel plate: a dock, empty or with a bike in it, or the pay column with its solar
 * mast; a map panel closes the row. The street is at -Z, where the bikes put their noses. A bike has its own origin between the wheels, everything else
 * the middle of the plate, DOCK further to the street.
 */
import { defineMaterial } from '../../core/materials.ts';
import { Geo, m4, type V2, type V3 } from '../../core/geo.ts';
import { rentalBike } from '../vehicles/rental.ts';
import type { Kit, PropSpec } from './kit.ts';
import { poster, text } from './lettering.ts';
import { P } from './mats.ts';

/** From the origin of a bike to the middle of its dock. */
const DOCK = 0.53, SLOT = 0.75, DEPTH = 0.8, TOP = 0.03;
const B = {
  plate: defineMaterial('prop.bike.plate', { color: [0.5, 0.505, 0.5], rough: 0.62, metal: 0.15, tex: 'plaster', texSize: 2.4 }),
  solar: defineMaterial('prop.solar', { color: [0.022, 0.03, 0.065], rough: 0.16, coat: 0.5 }),
  land: defineMaterial('prop.map.land', { color: [0.77, 0.88, 0.79], rough: 0.3, noSnow: true }),
  lake: defineMaterial('prop.map.lake', { color: [0.46, 0.72, 0.87], rough: 0.3, noSnow: true }),
  leaf: defineMaterial('prop.map.green', { color: [0.13, 0.62, 0.27], rough: 0.4, noSnow: true }),
};

function plate(k: Kit, w: number): void {
  const x = w / 2, z = DEPTH / 2; k.mat(B.plate).prism('x', [[-z, 0], [-z + 0.03, TOP], [z - 0.03, TOP], [z, 0]], -x, x);
  if (!k.near) return;
  // rust creeps out of the joint
  const line = (edge: number[], z0: number, z1: number, y: number): void => { const n = edge.length - 1, at = (i: number) => z0 + ((z1 - z0) * i) / n; for (let i = 0; i < n; i++) k.g.quad([x - edge[i]!, y, at(i)], [x - edge[i + 1]!, y, at(i + 1)], [x, y, at(i + 1)], [x, y, at(i)]); };
  k.mat(P.rust); line([0.001, 0.006, 0.013, 0.009, 0.016, 0.008, 0.004, 0.001], 0.06, z - 0.032, TOP + 0.002); line([0.001, 0.005, 0.008, 0.003, 0.001], -0.3, -0.1, TOP + 0.002); k.mat(P.ink); line([0.0025, 0.0025], 0.032 - z, z - 0.032, TOP + 0.004);
}

/** One of the two walls between which the front wheel stands; `s` = side. */
function wall(k: Kit, s: number): void {
  const g = new Geo(), IN = 0.062;
  // sections from the plate to the top: outer side, street side, bike side
  const row = (y: number, out: number, z0: number, z1: number, cut = 0): V3[] => {
    const o = out - cut, a = z0 + cut, b = z1 - cut, r = 0.026, c = r * 0.3, q: V2[] = k.near ? [[IN, b], [o - r * 0.6, b], [o - c * 0.4, b - c * 0.5], [o, b - r * 0.7], [o, a + r], [o - c, a + c], [o - r, a], [IN, a]] : [[IN, b], [o, b], [o, a], [IN, a]];
    return q.map(([x, z]): V3 => [x, y, z]);
  };
  const rows = [row(TOP - 0.004, 0.167, -0.142, 0.082), row(0.79, 0.113, -0.117, 0.07), ...(k.near ? [row(0.8, 0.113, -0.117, 0.07, 0.009)] : [])], top = rows.at(-1)!;
  g.use(P.grey).loft(rows, { closed: true }).smooth(38); const b = g.vertexCount; for (const p of top) g.v(p, [0, 1, 0], p[0], p[2]); for (let i = 1; i + 1 < top.length; i++) g.tri(b, b + i, b + i + 1);
  k.g.append(g, s > 0 ? undefined : m4.scale(-1, 1, 1));
}

function dock(k: Kit): void {
  plate(k, SLOT);
  if (!k.mid) { // two walls as one block with the dark head on it
    const g = k.g; g.use(P.grey).loft([[-0.165, 0.165, -0.142, 0.1, TOP], [-0.113, 0.113, -0.117, 0.07, 0.7]].map(([a, b, c, d, y]): V3[] => [[a!, y!, d!], [b!, y!, d!], [b!, y!, c!], [a!, y!, c!]]), { closed: true }).smooth(38);
    k.mat(P.plastic).box(0, 0.75, 0.02, 0.226, 0.1, 0.27, 0, 'y'); return;
  }
  for (const s of [1, -1]) {
    wall(k, s);
    // foot that guides the wheel, reaching out to the bike
    const a = s > 0 ? 0.05 : -0.152, b = s > 0 ? 0.152 : -0.05; k.mat(P.grey).prism('x', [[0.06, TOP - 0.004], [0.205, TOP - 0.004], [0.195, 0.232], [0.165, 0.262], [0.06, 0.315]], a, b, { bevel: 0.009, crease: 30 });
    // number keys on both sides of the lock
    k.mat(P.plastic).box(s * 0.094, 0.746, 0.118, 0.054, 0.108, 0.09, 0.009);
    if (k.near) k.move(s * 0.094, 0.746, 0.1642, (q) => { q.mat(P.charcoal).rect(-0.017, -0.045, 0.034, 0.09, 0); q.mat(P.white); for (let i = 0; i < 4; i++) q.dot(s * 0.006, 0.024 - i * 0.018, 0.0052, 0.002, 7); q.mat(B.leaf).rect(-0.012, 0.034, 0.024, 0.006, 0.002); });
  }
  k.mat(P.plastic).box(0, 0.762, 0.055, 0.226, 0.076, 0.05, 0.008);
  if (k.near) { k.mat(P.galv); for (const s of [1, -1]) k.tube([[s * 0.016, 0.73, 0.05], [s * 0.058, 0.4, -0.07]], 0.007, 4); k.mat(B.leaf).box(0, 0.8015, 0.05, 0.2, 0.004, 0.012, 0, 'y'); }
}

/** Two solar panels like wings on the end of a mast. */
function wings(k: Kit, y: number, z: number): void {
  const W = 0.78, D = 0.56, c = 0.02;
  for (const s of [1, -1]) k.at(m4.mul(m4.translate(s * 0.04, y, z), m4.mul(m4.rotX(0.42), m4.rotZ(s * 0.09))), (q) => {
    const x = s * (W / 2 + 0.02); q.mat(P.greyLight).box(x, 0, 0, W, 0.03, D, 0, 'Y'); q.at(m4.mul(m4.translate(x, 0.015, 0), m4.rotX(-Math.PI / 2)), (f) => {
      f.mat(P.greyLight).rect(-W / 2, -D / 2, W, D, 0); f.mat(B.solar);
      const n = f.pick(6, 3, 1), m = f.pick(4, 2, 1), w = (W - c * 2) / n, h = (D - c * 2) / m, e = f.pick(0.004, 0.006, 0);
      for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) f.rect(-W / 2 + c + i * w + e, -D / 2 + c + j * h + e, w - e * 2, h - e * 2, 0.004);
    });
  });
  if (k.mid) k.mat(P.charcoal).box(0, y - 0.02, z, 0.2, 0.05, 0.07, 0.008);
}

/** Pay column: black front with green fields to the pavement, grey flanks. */
function column(k: Kit): void {
  const g0 = 0.27, g1 = 0.235, H = 1.8, z = 0.125;
  k.mat(P.grey).prism('z', [[-g0, TOP], [g0, TOP], [g1, H], [-g1, H]], -z, z, { bevel: 0.014 });
  k.move(0, 0, z, (q) => {
    q.mat(P.black).poly([[-g0 + 0.03, TOP + 0.05], [g0 - 0.03, TOP + 0.05], [g1 - 0.026, H - 0.03], [-g1 + 0.026, H - 0.03]], 0.004);
    const field = (y: number, h: number, head: string, price: string, seed: number): void => {
      q.mat(B.leaf); if (q.near) q.stroke([[-0.17, y], [0.17, y], [0.17, y + h], [-0.17, y + h]], 0.006, 0.008, true); q.rect(-0.17, y + h - 0.046, 0.34, 0.046, 0.0085);
      if (!q.near) { q.mat(P.white).rect(-0.14, y + 0.03, 0.1, h - 0.1, 0.0085); return; }
      q.mat(P.ink); text(q, head, 0, y + h - 0.036, 0.026, { z: 0.0125, align: 'c', weight: 1.35 }); q.mat(P.white); text(q, price, -0.152, y + 0.036, h * 0.34, { z: 0.0085, weight: 1.45 }); q.print(0.022, y + h - 0.062, 0.135, h - 0.09, 3, seed, 0.0085);
    };
    if (!q.mid) { q.mat(B.leaf).rect(-0.17, 1.66, 0.34, 0.05, 0.009).rect(-0.12, 0.96, 0.25, 0.15, 0.009); return; }
    field(1.54, 0.19, 'PAY AS YOU GO', '$1', 5); field(1.31, 0.19, 'DAY PASS', '$15', 11);
    q.mat(P.glass).rect(-0.125, 1.13, 0.25, 0.13, 0.008);
    q.mat(B.leaf).rect(-0.125, 0.94, 0.25, 0.17, 0.008); q.mat(P.screen).rect(-0.055, 0.965, 0.11, 0.08, 0.0125);
    if (q.near) {
      q.mat(P.white); text(q, 'TAP TO START', 0, 1.068, 0.018, { z: 0.0125, align: 'c' }); q.print(-0.1, 0.9, 0.2, 0.22, 8, 3, 0.0085); text(q, '18+', -0.1, 0.5, 0.026, { z: 0.0085, weight: 1.3 }); q.print(0, 0.53, 0.1, 0.035, 2, 8, 0.0085);
      q.mat(P.plastic).box(0, 0.62, 0.012, 0.09, 0.034, 0.024, 0.005); q.mat(B.leaf).rect(-0.055, 0.38, 0.11, 0.06, 0.0085); q.mat(P.white); text(q, 'RECEIPT', 0, 0.41, 0.014, { z: 0.0125, align: 'c' });
    }
  });
}

/** White streets on pale green with the lake below them; the window is w × h with its lower left corner at (x, y). */
function cityMap(k: Kit, x: number, y: number, w: number, h: number): void {
  k.mat(B.land).rect(x, y, w, h, 0.004); const at = (u: number, v: number): V2 => [x + u * w, y + v * h];
  k.mat(B.lake).poly([at(0, 0), at(1, 0), at(1, 0.27), at(0.8, 0.22), at(0.62, 0.17), at(0.4, 0.13), at(0.2, 0.05), at(0.1, 0.09), at(0, 0.03)], 0.008);
  if (!k.mid) return;
  // streets run parallel to a shore that climbs to the right
  const lift = 0.2, street = (v: number, t: number): void => { k.poly([at(0, v), at(1, v + lift), at(1, v + lift + t), at(0, v + t)], 0.008); }, cross = (u: number, v: number, t: number): void => { const q = Math.min(1, u - 0.1); k.poly([at(u, v), at(u + t, v), at(q + t, 1), at(q, 1)], 0.008); };
  k.mat(P.white); for (const [v, t] of k.near ? [[0.13, 0.005], [0.2, 0.011], [0.29, 0.006], [0.37, 0.011], [0.46, 0.006], [0.53, 0.011], [0.62, 0.006], [0.7, 0.011], [0.785, 0.006]] as const : [[0.2, 0.013], [0.37, 0.013], [0.53, 0.013], [0.7, 0.013]] as const) street(v, t);
  for (const [u, t] of k.near ? [[0.14, 0.012], [0.26, 0.007], [0.38, 0.018], [0.5, 0.008], [0.63, 0.014], [0.76, 0.008], [0.9, 0.012]] as const : [[0.14, 0.014], [0.38, 0.018], [0.63, 0.014], [0.9, 0.014]] as const) cross(u, 0.15 + u * lift, t);
  if (!k.near) return;
  k.mat(B.leaf); for (const [u, v, a, b] of [[0.29, 0.66, 0.08, 0.07], [0.67, 0.57, 0.07, 0.05], [0.04, 0.45, 0.08, 0.06]] as const) k.poly([at(u, v), at(u + a, v + a * lift), at(u + a - b * 0.1, v + a * lift + b), at(u - b * 0.1, v + b)], 0.0082);
  for (let i = 0; i < 26; i++) { const u = ((i * 0.6180339 + 0.31) % 1) * 0.9 + 0.05, v = 0.26 + u * lift + ((i * 0.4142135 + 0.17) % 1) * 0.52; k.dot(...at(u, v), 0.0085, 0.0122, 6); }
  k.mat(P.red).dot(...at(0.52, 0.49), 0.016, 0.0126, 12);
}

/** Double-sided panel across the end of the row: name band, map to the outside (+X), advert to the bikes. */
function panel(k: Kit): void {
  const H = 2, W = 0.86; plate(k, 0.5);
  k.mat(P.black).slab(0, TOP, H - 0.02, 0, 0.11, W, 0);
  const side = k.pick<V2[]>([[-0.074, 0], [-0.07, 0.03], [-0.045, 0.052], [0, 0.06], [0.045, 0.052], [0.07, 0.03], [0.074, 0]], [[-0.074, 0], [-0.045, 0.052], [0.045, 0.052], [0.074, 0]], [[-0.07, 0], [-0.07, 0.055], [0.07, 0.055], [0.07, 0]]);
  k.mat(P.grey); for (const s of [1, -1]) k.prism('y', side.map(([x, z]): V2 => [x, s * (W / 2 + z)]), TOP, H, { crease: 50 }); k.box(0, H - 0.012, 0, 0.15, 0.024, W, 0);
  for (const s of [1, -1]) k.move(s * 0.055, 0, 0, (q) => {
    if (s > 0) cityMap(q, -0.38, 0.47, 0.76, 1.28); else poster(q, -0.38, 0.47, 0.76, 1.28, 2, false, 0.004);
    if (!q.mid) return;
    q.mat(B.leaf).dot(0.345, 1.87, 0.032, 0.004, 14); q.mat(P.white).rect(-0.07, 0.24, 0.14, 0.05, 0.004);
    if (q.near) { q.mat(P.ink).print(-0.055, 0.28, 0.11, 0.026, 1, 4, 0.0082, 0.1); q.mat(P.grey); for (const y of [0.42, 1.78]) q.rect(-0.43, y, 0.86, 0.006, 0.004); }
  }, (s * Math.PI) / 2);
}

const bike = (electric: boolean): PropSpec => ({ lodDist: [9, 28], maxDist: 170, solid: 0.5, build(k) { rentalBike(k.g, k.lod, { electric }); k.move(0, 0, -DOCK, dock); } });
/** A dock with a classic bike; the instance colour paints the sides of its mudguards. */
export const bike_share = bike(false);
/** A dock with an electric bike. */
export const bike_ebike = bike(true);
export const bike_dock: PropSpec = { lodDist: [9, 28], maxDist: 170, solid: 0.35, build: dock };
export const bike_kiosk: PropSpec = {
  lodDist: [10, 34], maxDist: 220, solid: 0.38,
  build(k) { plate(k, SLOT); column(k); k.mat(P.charcoal).tube(k.fillet([[0, 1.5, -0.155], [0, 2.05, -0.155], [0, 2.75, 0.34], [0, 3.3, 0.34]], 0.3, 4), 0.03, 8); wings(k, 3.32, 0.34); },
};
export const bike_map: PropSpec = { lodDist: [10, 34], maxDist: 220, solid: 0.42, build: panel };
/** Map panel of stations without a pay column: it carries the solar mast itself. */
export const bike_smart: PropSpec = { lodDist: [10, 34], maxDist: 220, solid: 0.42, build(k) { panel(k); k.mat(P.charcoal).cyl([0, 1.98, 0], [0, 3.42, 0], 0.035, 0.03, 8, false); wings(k, 3.44, 0); } };
