/** The shape of tree trunks near the ground: where the middle is and how thick, for whoever climbs them. */
import type { PackedGeo } from './pack.ts';

const STEP = 0.3, CUTS = 11;
/** Middle (x, z) and radius of a trunk every 30 cm, in the tree's own space. */
export function trunkOf(wood: PackedGeo): Float32Array {
  const out = new Float32Array(CUTS * 3), f = new Float32Array(wood.buf), idx = wood.opaque ?? wood.cut; if (!idx) return out;
  for (let c = 0; c < CUTS; c++) {
    const y = c * STEP + 0.02, X: number[] = [], Z: number[] = [], L: number[] = []; let sum = 0, mx = 0, mz = 0;
    for (let i = 0; i < idx.length; i += 3) {
      let n = 0, ax = 0, az = 0, bx = 0, bz = 0; for (let e = 0; e < 3; e++) { const p = idx[i + e]! * 7, q = idx[i + ((e + 1) % 3)]! * 7, y0 = f[p + 1]! - y, y1 = f[q + 1]! - y; if (y0 >= 0 === y1 >= 0) continue; const t = y0 / (y0 - y1), x = f[p]! + (f[q]! - f[p]!) * t, z = f[p + 2]! + (f[q + 2]! - f[p + 2]!) * t; if (n++) { bx = x; bz = z; } else { ax = x; az = z; } }
      if (n < 2 || Math.hypot(ax, az) > 0.75) continue; const l = Math.hypot(bx - ax, bz - az); X.push((ax + bx) / 2); Z.push((az + bz) / 2); L.push(l); sum += l; mx += ((ax + bx) / 2) * l; mz += ((az + bz) / 2) * l;
    }
    if (!sum) { if (c) out.copyWithin(c * 3, c * 3 - 3, c * 3); continue; } mx /= sum; mz /= sum; let r = 0; for (let i = 0; i < L.length; i++) r += Math.hypot(X[i]! - mx, Z[i]! - mz) * L[i]!; out[c * 3] = mx; out[c * 3 + 1] = mz; out[c * 3 + 2] = r / sum;
  }
  return out;
}

/** All trees of the city by their number in streets.json. World tells it the shape of every model once, then where each tree got which one. */
export class Trunks {
  private readonly known = new Map<number, Float32Array>(); private made = 0; private readonly shape: Float32Array[] = []; private readonly wide: Float32Array; private readonly tall: Float32Array; private readonly sin: Float32Array; private readonly cos: Float32Array;
  constructor(private readonly n: number) { this.wide = new Float32Array(n); this.tall = new Float32Array(n); this.sin = new Float32Array(n); this.cos = new Float32Array(n); }
  learn(model: number, wood: PackedGeo): void { this.known.set(model, trunkOf(wood)); }
  /** The next tree in the order of streets.json. */
  add(model: number, sx: number, sy: number, yaw: number): void { const i = this.made++; if (i >= this.n) return; this.shape[i] = this.known.get(model)!; this.wide[i] = sx; this.tall[i] = sy; this.sin[i] = Math.sin(yaw); this.cos[i] = Math.cos(yaw); }
  /** Middle, relative to the foot, and radius at a height above the ground. */
  at(i: number, y: number, out: Float32Array): void {
    const s = this.shape[i]; if (!s) { out[0] = out[1] = 0; out[2] = 0.18; return; } const h = Math.min(CUTS - 1.001, Math.max(0, y / this.tall[i]! / STEP)), a = Math.floor(h) * 3, t = h - Math.floor(h), w = this.wide[i]!, x = (s[a]! + (s[a + 3]! - s[a]!) * t) * w, z = (s[a + 1]! + (s[a + 4]! - s[a + 1]!) * t) * w, S = this.sin[i]!, C = this.cos[i]!; out[0] = C * x + S * z; out[1] = C * z - S * x; out[2] = (s[a + 2]! + (s[a + 5]! - s[a + 2]!) * t) * w;
  }
}
