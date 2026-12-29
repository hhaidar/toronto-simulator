/** Signed distance to the water's edge, and how open to the weather each patch of water is. */
import type { StreetsFile } from '../../shared/city-types.ts';
import { AROUND } from '../../shared/around.ts';

export interface ShoreField {
  x0: number; z0: number; /** metres per texel */ cell: number; w: number; h: number;
  /** Two values per texel: metres to the edge (positive over water, negative on land), openness 0..1. */ data: Float32Array;
}

/** Exact distances: every texel learns its nearest edge from its neighbours, then measures to that edge itself. */
export function distanceField(rings: number[][], x0: number, z0: number, cell: number, w: number, h: number): Float32Array {
  const seg: number[] = [], pad = 40 * cell;
  for (const r of rings) for (let i = 0, j = r.length - 2; i < r.length; j = i, i += 2) {
    const ax = r[j]!, az = r[j + 1]!, bx = r[i]!, bz = r[i + 1]!;
    if (Math.max(ax, bx) < x0 - pad || Math.min(ax, bx) > x0 + w * cell + pad || Math.max(az, bz) < z0 - pad || Math.min(az, bz) > z0 + h * cell + pad) continue;
    seg.push(ax, az, bx, bz);
  }
  const best = new Float32Array(w * h).fill(1e12), who = new Int32Array(w * h).fill(-1);
  const d2 = (s: number, x: number, z: number) => {
    const ax = seg[s]!, az = seg[s + 1]!, ex = seg[s + 2]! - ax, ez = seg[s + 3]! - az, l = ex * ex + ez * ez, t = l > 0 ? Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / l)) : 0, px = ax + ex * t - x, pz = az + ez * t - z;
    return px * px + pz * pz;
  };
  const X = (i: number) => x0 + (i + 0.5) * cell, Z = (j: number) => z0 + (j + 0.5) * cell;
  const offer = (o: number, s: number, x: number, z: number) => { const d = d2(s, x, z); if (d < best[o]!) { best[o] = d; who[o] = s; } };
  const clampI = (v: number) => Math.max(0, Math.min(w - 1, v)), clampJ = (v: number) => Math.max(0, Math.min(h - 1, v));
  for (let s = 0; s < seg.length; s += 4) { // texels along each edge
    const n = Math.max(1, Math.ceil(Math.hypot(seg[s + 2]! - seg[s]!, seg[s + 3]! - seg[s + 1]!) / (cell * 0.7)));
    for (let q = 0; q <= n; q++) {
      const i = clampI(Math.floor((seg[s]! + ((seg[s + 2]! - seg[s]!) * q) / n - x0) / cell)), j = clampJ(Math.floor((seg[s + 1]! + ((seg[s + 3]! - seg[s + 1]!) * q) / n - z0) / cell));
      offer(j * w + i, s, X(i), Z(j));
    }
  }
  const sweep = (dir: 1 | -1) => {
    for (let jj = 0; jj < h; jj++) {
      const j = dir > 0 ? jj : h - 1 - jj, z = Z(j), pj = j - dir, row = j * w, prev = pj * w, ok = pj >= 0 && pj < h;
      for (const d of [1, -1]) for (let ii = 0; ii < w; ii++) {
        const i = d > 0 ? ii : w - 1 - ii, x = X(i), o = row + i, side = i - d;
        if (side >= 0 && side < w && who[row + side]! >= 0 && who[row + side] !== who[o]) offer(o, who[row + side]!, x, z);
        if (ok) for (let k = -1; k <= 1; k++) { const q = i + k; if (q >= 0 && q < w && who[prev + q]! >= 0 && who[prev + q] !== who[o]) offer(o, who[prev + q]!, x, z); }
      }
    }
  };
  sweep(1); sweep(-1); sweep(1);
  // which side of the edge: even-odd along each row
  const out = new Float32Array(w * h), cross: number[] = [];
  for (let j = 0; j < h; j++) {
    const z = Z(j); cross.length = 0;
    for (const r of rings) for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) if (r[i + 1]! > z !== r[k + 1]! > z) cross.push(r[i]! + ((z - r[i + 1]!) * (r[k]! - r[i]!)) / (r[k + 1]! - r[i + 1]!));
    cross.sort((a, b) => a - b); let c = 0, wet = false;
    for (let i = 0; i < w; i++) { const x = X(i); while (c < cross.length && cross[c]! < x) { c++; wet = !wet; } out[j * w + i] = Math.sqrt(Math.min(best[j * w + i]!, 1e6)) * (wet ? 1 : -1); }
  }
  return out;
}

/** Mean clear distance over 16 headings, as a share of `reach`. Slips and corners score low, the open harbour close to 1. */
function openness(d: Float32Array, w: number, h: number, cell: number, step: number, reach: number): Float32Array {
  const ow = Math.ceil(w / step), oh = Math.ceil(h / step), out = new Float32Array(ow * oh);
  for (let j = 0; j < oh; j++) for (let i = 0; i < ow; i++) {
    const ci = Math.min(w - 1, i * step + (step >> 1)), cj = Math.min(h - 1, j * step + (step >> 1)); if (d[cj * w + ci]! < -step * cell) continue;
    let sum = 0;
    for (let a = 0; a < 16; a++) {
      const dx = Math.cos((a * Math.PI) / 8), dz = Math.sin((a * Math.PI) / 8); let t = cell;
      for (let q = 0; q < 24 && t < reach; q++) { const x = Math.floor(ci + (dx * t) / cell), z = Math.floor(cj + (dz * t) / cell); if (x < 0 || z < 0 || x >= w || z >= h) { t = reach; break; } const v = d[z * w + x]!; if (v < cell * 0.6 && q > 1) break; t += Math.max(v, cell); }
      sum += Math.min(t, reach) / reach;
    }
    out[j * ow + i] = sum / 16;
  }
  return out;
}

function field(rings: number[][], x0: number, z0: number, cell: number, w: number, h: number, step: number, reach: number): ShoreField {
  const d = distanceField(rings, x0, z0, cell, w, h), o = openness(d, w, h, cell, step, reach), ow = Math.ceil(w / step), oh = Math.ceil(h / step), data = new Float32Array(w * h * 2);
  const at = (i: number, j: number) => o[Math.max(0, Math.min(oh - 1, j)) * ow + Math.max(0, Math.min(ow - 1, i))]!;
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const u = (i + 0.5) / step - 0.5, v = (j + 0.5) / step - 0.5, a = Math.floor(u), b = Math.floor(v), f = u - a, g = v - b, q = (j * w + i) * 2;
    data[q] = d[j * w + i]!; data[q + 1] = (at(a, b) * (1 - f) + at(a + 1, b) * f) * (1 - g) + (at(a, b + 1) * (1 - f) + at(a + 1, b + 1) * f) * g;
  }
  return { x0, z0, cell, w, h, data };
}

/** The quays in detail, and everything out to the islands more coarsely. Where the lake lies kilometres away, all of it is open water. */
export function buildShoreField(streets: Pick<StreetsFile, 'lake'>): { near: ShoreField; far: ShoreField } {
  const rings = streets.lake.flatMap((p) => [p.outer, ...(p.holes ?? [])]);
  const [x0, z0, cell, w, h] = AROUND.lake; return { near: field(rings, ...AROUND.shore, 4, 300), far: AROUND.own ? field(rings, x0, z0, cell, w, h, 2, 700) : { x0, z0, cell, w, h, data: new Float32Array(w * h * 2).map((_, i) => (i & 1 ? 1 : 2000)) } };
}
