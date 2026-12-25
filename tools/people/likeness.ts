/** Judges simplified meshes the way people see them: by their pictures from all sides at eye level, in real poses. */
import { basis, rasterise } from './raster.ts';
import { N, palette } from './rig.ts';
import { type Mesh, skinNormals, skinPoints } from './skin.ts';

const VIEWS = 6, /** difference of two colours, summed over red, green and blue, that the eye takes for a spot */ SPOT = 85, HEAD = new Set([palette(N.head!), palette(N.jaw!)]);
export interface Verdict { /** mean difference over all pixels: 0 = same picture, 1 = nothing in common */ cost: number; /** vertices of the full mesh where a spot of wrong colour was seen, and how large it is */ spots: Map<number, number> }

/** Returns a function that compares a mesh with `src`. Outline, garments and light count, and the head counts double: that is where people look. */
export function likeness(src: Mesh, poses: Float32Array[], atlas: Uint8Array, size: number, pxPerMetre: number): (m: Mesh) => Verdict {
  const shots = poses.flatMap((M, i) => {
    const p = skinPoints(M, src), lo = [Infinity, Infinity, Infinity], hi = [-Infinity, -Infinity, -Infinity], used = new Set(src.indices);
    for (const v of used) for (let k = 0; k < 3; k++) { lo[k] = Math.min(lo[k]!, p[v * 3 + k]!); hi[k] = Math.max(hi[k]!, p[v * 3 + k]!); }
    const c = lo.map((v, k) => (v + hi[k]!) / 2), S = Math.ceil((Math.hypot(...lo.map((v, k) => hi[k]! - v)) + 0.1) * pxPerMetre);
    return Array.from({ length: VIEWS }, (_, k) => { const a = ((k + i / poses.length) * 2 * Math.PI) / VIEWS, d = [Math.sin(a) * 0.996, -0.09, Math.cos(a) * 0.996]; return { M, c, S, d }; });
  });
  /** Per pixel: lit colour (NaN where nothing is seen), weight; and the triangle it belongs to. */
  const paint = (m: Mesh): { px: Float32Array; tri: Int32Array }[] => {
    const skins = new Map<Float32Array, { p: Float32Array; n: Float32Array }>(), I = m.indices;
    return shots.map(({ M, c, S, d }) => {
      let s = skins.get(M); if (!s) skins.set(M, (s = { p: skinPoints(M, m), n: skinNormals(M, m) }));
      const { right, up } = basis(d), L = [0, 1, 2].map((k) => (-d[k]! + up[k]! * 0.9 + right[k]! * 0.4) / 1.4), px = new Float32Array(S * S * 4).fill(NaN);
      const texel = (t: number, a: number, b: number) => { const w = [a, b, 1 - a - b]; let u = 0, v = 0; for (let k = 0; k < 3; k++) { const i = I[t * 3 + k]! * 2; u += m.uvs[i]! * w[k]!; v += m.uvs[i + 1]! * w[k]!; } return (Math.min(size - 1, (v * size) | 0) * size + Math.min(size - 1, (u * size) | 0)) * 4; };
      const r = rasterise(s.p, I, right, up, d, c, pxPerMetre, S, S, (t, a, b) => atlas[texel(t, a, b) + 3]! > 127, false);
      for (let o = 0; o < S * S; o++) {
        const t = r.tri[o]!; if (t < 0) continue;
        const a = r.b0[o]!, b = r.b1[o]!, w = [a, b, 1 - a - b]; let g = 0, l = 0; for (let e = 0; e < 3; e++) { let x = 0; for (let k = 0; k < 3; k++) x += s.n[I[t * 3 + k]! * 3 + e]! * w[k]!; g += x * L[e]!; l += x * x; }
        const lit = 0.5 + 0.6 * Math.max(0, g / (Math.sqrt(l) || 1)), q = texel(t, a, b); for (let k = 0; k < 3; k++) px[o * 4 + k] = atlas[q + k]! * lit; px[o * 4 + 3] = HEAD.has(m.joints[I[t * 3]! * 4]!) ? 2 : 1;
      }
      return { px, tri: Int32Array.from(r.tri) };
    });
  };
  const real = paint(src), far = (a: Float32Array, o: number, b: Float32Array, q: number) => Math.abs(a[o]! - b[q]!) + Math.abs(a[o + 1]! - b[q + 1]!) + Math.abs(a[o + 2]! - b[q + 2]!);
  /** Is the colour of a pixel nowhere to be found within two pixels of the same place in the other picture? Then a texture is stretched or something like a pair of glasses is gone. */
  const alien = (a: Float32Array, o: number, b: Float32Array, S: number) => { for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) if (far(a, o, b, o + (y * S + x) * 4) < SPOT) return 0; return 1; }; // NaN compares false
  return (m) => {
    let sum = 0, n = 0; const spots = new Map<number, number>();
    paint(m).forEach(({ px: now }, i) => {
      const { px: was, tri } = real[i]!, S = shots[i]!.S;
      for (let o = 0; o < now.length; o += 4) {
        const gone = Number.isNaN(now[o]!), extra = Number.isNaN(was[o]!); if (gone && extra) continue;
        const w = Math.max(now[o + 3]! || 0, was[o + 3]! || 0), d = gone || extra ? 0 : far(now, o, was, o); n += w; sum += w * (gone || extra ? 1 : Math.min(1, d / 300)); if (d <= SPOT) continue;
        const a = alien(now, o, was, S) + alien(was, o, now, S); if (!a) continue;
        sum += w * a * 2; for (let k = 0; k < 3; k++) { const v = src.indices[tri[o / 4]! * 3 + k]!; spots.set(v, (spots.get(v) ?? 0) + a); }
      }
    });
    return { cost: sum / Math.max(1, n), spots };
  };
}
