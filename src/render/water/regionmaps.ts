/**
 * The ground beyond the modelled square as satellites and aircraft have seen it (baked by tools/data/region.ts). A worker unpacks the pictures and packs them again the way
 * graphics chips read them, four bits a pixel, so that a whole region fits into 23 MB.
 */
import { at } from '../../shared/at.ts';
import { WORLD } from '../../shared/geo-ref.ts';
import { ask } from '../../shared/ask.ts';
import { AWAKE } from '../../shared/awake.ts';
import { hire } from '../../shared/room.ts';

/** How far the finer picture reaches beyond the modelled part of the city: west, north, east, south. */
const AROUND = [3740, 3600, 3940, 3440] as const, WEST = WORLD.minX - AROUND[0], NORTH = WORLD.minZ - AROUND[1];
/** North-west corner, metres per pixel, size: the harbour with the inner city, and as far as one can see from the CN Tower. */
export const NEAR = [WEST, NORTH, 2.5, (WORLD.maxX + AROUND[2] - WEST) / 2.5, (WORLD.maxZ + AROUND[3] - NORTH) / 2.5] as const, FAR = [-14950, -15500, 7.2, 4096, 3072] as const;
/** Trees of trees.bin stand between these lines: west, north, east, south. */
export const WOODED = [WORLD.minX - 2780, WORLD.minZ - 2760, WORLD.maxX + 2980, WORLD.maxZ + 3480] as const;
/** Between these distances from the eye they dissolve into the painted ground: first in the city, then on the islands, which one sees across the water (south of z = ISLES). */
export const TREES_END = [2350, 2600, 4900, 5200] as const, ISLES = 1000;

/** Blocks of BC1 for every level of every layer. */
export interface Picture { w: number; h: number; layers: Uint8Array[][] }
export interface Region {
  /** Twice the share of light that the ground gives back on a clear day in August, as sRGB. */ near: Picture; far: Picture;
  /** An eighth of the factor by which leaves and lawns differ from that in spring, in autumn and in a winter without snow; in a fourth layer the shares of treetops and roofs. */ year: Picture;
  /** How white the ground is under snow (square root), street light, open water. */ maps: Picture;
}
interface Order { file: Blob; /** pictures stacked in the file */ layers: number; levels: number; srgb: boolean }

/** The worker. It is sent over as text, so it must not refer to anything outside its own body. */
function work(): void {
  const LIN = new Float32Array(256), CODE = new Uint8Array(4097); for (let i = 0; i < 256; i++) { const v = i / 255; LIN[i] = v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; } for (let i = 0; i <= 4096; i++) { const v = i / 4096; CODE[i] = Math.round((v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055) * 255); }
  /** Half the size, averaged in linear light. */
  const half = (d: Uint8ClampedArray, w: number, h: number, srgb: boolean): Uint8ClampedArray => {
    const W = Math.max(1, w >> 1), H = Math.max(1, h >> 1), o = new Uint8ClampedArray(W * H * 4); for (let j = 0, q = 0; j < H; j++) for (let i = 0; i < W; i++, q += 4) { const a = (Math.min(j * 2, h - 1) * w + Math.min(i * 2, w - 1)) * 4, r = w > 1 ? 4 : 0, b = a + (h > 1 ? w * 4 : 0); for (let c = 0; c < 3; c++) o[q + c] = srgb ? CODE[((LIN[d[a + c]!]! + LIN[d[a + r + c]!]! + LIN[d[b + c]!]! + LIN[d[b + r + c]!]!) * 1024 + 0.5) | 0]! : (d[a + c]! + d[a + r + c]! + d[b + c]! + d[b + r + c]! + 2) >> 2; } return o;
  };
  const R = new Int32Array(16), G = new Int32Array(16), B = new Int32Array(16), K = new Uint8Array(16), to565 = (r: number, g: number, b: number) => (Math.max(0, Math.min(31, Math.round((r * 31) / 255))) << 11) | (Math.max(0, Math.min(63, Math.round((g * 63) / 255))) << 5) | Math.max(0, Math.min(31, Math.round((b * 31) / 255)));
  /** Two colours per block of 4 x 4 pixels, and for every pixel how far it lies between them. */
  const pack = (d: Uint8ClampedArray, w: number, h: number): Uint8Array => {
    const nx = (w + 3) >> 2, ny = (h + 3) >> 2, out = new Uint32Array(nx * ny * 2);
    for (let v = 0, q = 0; v < ny; v++) for (let u = 0; u < nx; u++, q += 2) {
      let r0 = 255, g0 = 255, b0 = 255, r1 = 0, g1 = 0, b1 = 0, rs = 0, gs = 0, bs = 0; for (let i = 0; i < 16; i++) { const o = (Math.min(h - 1, v * 4 + (i >> 2)) * w + Math.min(w - 1, u * 4 + (i & 3))) * 4, r = (R[i] = d[o]!), g = (G[i] = d[o + 1]!), b = (B[i] = d[o + 2]!); rs += r; gs += g; bs += b; if (r < r0) r0 = r; if (r > r1) r1 = r; if (g < g0) g0 = g; if (g > g1) g1 = g; if (b < b0) b0 = b; if (b > b1) b1 = b; }
      rs /= 16; gs /= 16; bs /= 16; let rg = 0, bg = 0; for (let i = 0; i < 16; i++) { const g = G[i]! - gs; rg += (R[i]! - rs) * g; bg += (B[i]! - bs) * g; } if (rg < 0) { const t = r0; r0 = r1; r1 = t; } if (bg < 0) { const t = b0; b0 = b1; b1 = t; }
      const ir = (r1 - r0) / 14, ig = (g1 - g0) / 14, ib = (b1 - b0) / 14; let c0 = to565(r1 - ir, g1 - ig, b1 - ib), c1 = to565(r0 + ir, g0 + ig, b0 + ib), bits = 0;
      for (let pass = 0; ; pass++) {
        if (c0 < c1) { const t = c0; c0 = c1; c1 = t; } bits = 0; if (c0 === c1) break;
        const ar = ((c0 >> 11) * 255) / 31, ag = (((c0 >> 5) & 63) * 255) / 63, ab = ((c0 & 31) * 255) / 31, dr = ((c1 >> 11) * 255) / 31 - ar, dg = (((c1 >> 5) & 63) * 255) / 63 - ag, db = ((c1 & 31) * 255) / 31 - ab, k = 3 / (dr * dr + dg * dg + db * db);
        for (let i = 0; i < 16; i++) { const t = ((R[i]! - ar) * dr + (G[i]! - ag) * dg + (B[i]! - ab) * db) * k + 0.5, s = t < 0 ? 0 : t > 3 ? 3 : t | 0; K[i] = s; bits |= (s === 0 ? 0 : s === 3 ? 1 : s + 1) << (i * 2); }
        if (pass) break; let aa = 0, bb = 0, cc = 0, xr = 0, xg = 0, xb = 0, yr = 0, yg = 0, yb = 0; for (let i = 0; i < 16; i++) { const t = K[i]! / 3, s = 1 - t, r = R[i]!, g = G[i]!, b = B[i]!; aa += s * s; bb += t * t; cc += s * t; xr += s * r; xg += s * g; xb += s * b; yr += t * r; yg += t * g; yb += t * b; } // the two colours that fit these steps best
        const det = aa * bb - cc * cc; if (det < 1e-3) break; const n0 = to565((xr * bb - yr * cc) / det, (xg * bb - yg * cc) / det, (xb * bb - yb * cc) / det), n1 = to565((yr * aa - xr * cc) / det, (yg * aa - xg * cc) / det, (yb * aa - xb * cc) / det); if (n0 === c0 && n1 === c1) break; c0 = n0; c1 = n1;
      }
      out[q] = c0 | (c1 << 16); out[q + 1] = bits;
    }
    return new Uint8Array(out.buffer);
  };
  self.onmessage = async (e: MessageEvent) => {
    const { file, layers, levels, srgb } = e.data as Order;
    const bmp = await createImageBitmap(file, { colorSpaceConversion: 'none', premultiplyAlpha: 'none' }), w = bmp.width, h = bmp.height / layers, g = new OffscreenCanvas(w, bmp.height).getContext('2d', { willReadFrequently: true })!; g.drawImage(bmp, 0, 0); bmp.close();
    const out = Array.from({ length: layers }, (_, l) => { let d = g.getImageData(0, l * h, w, h).data as Uint8ClampedArray, a = w, b = h; return Array.from({ length: levels }, (_, i) => { if (i) { d = half(d, a, b, srgb); a = Math.max(1, a >> 1); b = Math.max(1, b >> 1); } return pack(d, a, b); }); });
    (self as unknown as Worker).postMessage({ w, h, layers: out } satisfies Picture, out.flat().map((v) => v.buffer) as Transferable[]);
  };
}

export async function loadRegion(): Promise<Region> {
  const code = URL.createObjectURL(new Blob([`postMessage('${AWAKE}');addEventListener('unhandledrejection',(e)=>reportError(e.reason));(${work.toString()})()`], { type: 'text/javascript' }));
  const load = async (name: string, layers: number, levels: number, srgb = true) => { const r = await ask(at(`/data/region/${name}.avif`)); if (!r.ok) throw new Error(`${name}: HTTP ${r.status}`); const file = await r.blob(), w = hire(code); return new Promise<Picture>((done, fail) => { w.onmessage = (e) => done(e.data as Picture); w.onerror = (e) => fail(new Error(`${name}: ${e.message}`)); w.postMessage({ file, layers, levels, srgb } satisfies Order); }).finally(() => w.terminate()); };
  try { const [near, far, year, maps] = await Promise.all([load('near', 1, 9), load('far', 1, 9), load('year', 4, 6), load('maps', 1, 8, false)]); return { near, far, year, maps }; } finally { URL.revokeObjectURL(code); }
}

/** Plain pixels out of one level, for chips that cannot read blocks. */
export function unpack(blocks: Uint8Array, w: number, h: number): Uint8Array {
  const b = new Uint32Array(blocks.buffer, blocks.byteOffset, blocks.length >> 2), out = new Uint8Array(w * h * 4), nx = (w + 3) >> 2, c = new Uint8Array(12);
  for (let q = 0; q < b.length; q += 2) { const two = b[q]!, bits = b[q + 1]!, x = ((q >> 1) % nx) * 4, y = (((q >> 1) / nx) | 0) * 4; [two & 0xffff, two >>> 16].forEach((v, i) => { c[i * 3] = ((v >> 11) * 255) / 31; c[i * 3 + 1] = (((v >> 5) & 63) * 255) / 63; c[i * 3 + 2] = ((v & 31) * 255) / 31; }); for (let k = 0; k < 3; k++) { c[6 + k] = (2 * c[k]! + c[3 + k]!) / 3; c[9 + k] = (c[k]! + 2 * c[3 + k]!) / 3; }
    for (let i = 0; i < 16; i++) { const px = x + (i & 3), py = y + (i >> 2); if (px >= w || py >= h) continue; const o = (py * w + px) * 4, k = ((bits >>> (i * 2)) & 3) * 3; out[o] = c[k]!; out[o + 1] = c[k + 1]!; out[o + 2] = c[k + 2]!; out[o + 3] = 255; } }
  return out;
}
