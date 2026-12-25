/** Film → display image: automatic exposure on what is lit (not on the lamps), a short shoulder, sRGB. */
const lum = (r: number, g: number, b: number) => 0.2126 * r + 0.7152 * g + 0.0722 * b;

export function exposure(film: Float32Array, n: number, ev: number): number {
  const l: number[] = []; let logSum = 0;
  for (let i = 0; i < n * n; i += 3) { const v = lum(film[i * 4]!, film[i * 4 + 1]!, film[i * 4 + 2]!); l.push(v); logSum += Math.log(Math.max(1e-4, v)); }
  l.sort((a, b) => a - b);
  const p90 = l[Math.floor(l.length * 0.9)]!, geo = Math.exp(logSum / l.length);
  return Math.sqrt((0.62 / Math.max(1e-4, p90)) * (0.17 / Math.max(1e-4, geo))) * 2 ** ev;
}
/** Straight line up to 0.7, then a smooth roll-off that reaches 1 at about 3. */
export const shoulder = (x: number) => (x < 0.7 ? x : 0.7 + 0.3 * (1 - Math.exp(-(x - 0.7) / 0.42)));
/** `k` = exposure(); the layers of one room must share it. */
export function develop(film: Float32Array, n: number, k: number): Buffer {
  const out = Buffer.alloc(n * n * 3);
  for (let i = 0; i < n * n; i++) {
    let r = film[i * 4]! * k, g = film[i * 4 + 1]! * k, b = film[i * 4 + 2]! * k;
    // roll off by the largest channel to keep the hue of lamps, then let very bright ones bleach a little
    const m = Math.max(r, g, b), s = m > 0 ? shoulder(m) / m : 1, w = Math.min(0.75, Math.max(0, (m - 1.2) * 0.16)); r *= s; g *= s; b *= s; const t = Math.max(r, g, b); r += (t - r) * w; g += (t - g) * w; b += (t - b) * w;
    for (const [c, v] of [r, g, b].entries()) out[i * 3 + c] = Math.max(0, Math.min(255, Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055))));
  }
  return out;
}

const linear = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
/** The way back: display image (4 bytes per pixel) → light × k. What was too bright for the picture comes back as about 3. */
export function undevelop(img: ArrayLike<number>, n: number): Float32Array {
  const out = new Float32Array(n * 4);
  for (let i = 0; i < n * 4; i += 4) {
    const r = linear[img[i]!]!, g = linear[img[i + 1]!]!, b = linear[img[i + 2]!]!, t = Math.max(r, g, b); if (t < 0.7) { out[i] = r; out[i + 1] = g; out[i + 2] = b; continue; }
    const m = 0.7 - 0.42 * Math.log(1 - Math.min(0.996, (t - 0.7) / 0.3)), w = Math.min(0.75, Math.max(0, (m - 1.2) * 0.16)); let c = 0; for (const v of [r, g, b]) out[i + c++] = (Math.max(0, v - t * w) / (1 - w)) * (m / t);
  }
  return out;
}
/** Sums of toned samples (rgb + count) → sRGB, 3 bytes per pixel. */
export function encode(sum: Float32Array): Uint8Array {
  const n = sum.length / 4, out = new Uint8Array(n * 3), N = 4096, table = Uint8Array.from({ length: N + 1 }, (_, i) => { const v = (i / N) ** 2; return Math.round(255 * (v <= 0.0031308 ? v * 12.92 : 1.055 * v ** (1 / 2.4) - 0.055)); });
  for (let i = 0; i < n; i++) { const k = 1 / Math.max(1, sum[i * 4 + 3]!); for (let c = 0; c < 3; c++) out[i * 3 + c] = table[Math.round(Math.sqrt(Math.min(1, Math.max(0, sum[i * 4 + c]! * k))) * N)]!; } return out;
}
