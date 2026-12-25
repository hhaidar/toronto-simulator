/** Small float-image toolkit for seamless textures. Every filter wraps around, so a seamless input stays seamless. */
import sharp, { type Sharp } from 'sharp';

export interface Plane { w: number; h: number; d: Float32Array }
export interface Rgb { w: number; h: number; r: Float32Array; g: Float32Array; b: Float32Array }

export const toLin = (v: number) => (v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4));
export const toSrgb = (v: number) => (v <= 0.0031308 ? v * 12.92 : 1.055 * Math.pow(v, 1 / 2.4) - 0.055);
const LIN8 = Float32Array.from({ length: 256 }, (_, i) => toLin(i / 255));
export const clamp = (v: number, a = 0, b = 1) => (v < a ? a : v > b ? b : v);
export const plane = (w: number, h: number, fill = 0): Plane => ({ w, h, d: fill ? new Float32Array(w * h).fill(fill) : new Float32Array(w * h) });

/** sRGB file → linear RGB planes. */
export async function readRgb(file: string): Promise<Rgb> {
  const { data, info } = await sharp(file).removeAlpha().toColourspace('srgb').raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true });
  const n = info.width * info.height, c = info.channels, o: Rgb = { w: info.width, h: info.height, r: new Float32Array(n), g: new Float32Array(n), b: new Float32Array(n) };
  for (let i = 0; i < n; i++) { o.r[i] = LIN8[data[i * c]!]!; o.g[i] = LIN8[data[i * c + (c > 1 ? 1 : 0)]!]!; o.b[i] = LIN8[data[i * c + (c > 1 ? 2 : 0)]!]!; }
  return o;
}

/** Data map (normal, roughness, …) → planes with raw 0..1 values, no gamma. */
export async function readData(file: string): Promise<Rgb> {
  const { data, info } = await sharp(file).removeAlpha().raw({ depth: 'uchar' }).toBuffer({ resolveWithObject: true });
  const n = info.width * info.height, c = info.channels, o: Rgb = { w: info.width, h: info.height, r: new Float32Array(n), g: new Float32Array(n), b: new Float32Array(n) };
  for (let i = 0; i < n; i++) { o.r[i] = data[i * c]! / 255; o.g[i] = data[i * c + (c > 1 ? 1 : 0)]! / 255; o.b[i] = data[i * c + (c > 2 ? 2 : 0)]! / 255; }
  return o;
}

/** Single channel at full bit depth (16-bit displacement PNGs keep their precision). */
export async function readGray(file: string): Promise<Plane> {
  const md = await sharp(file).metadata(), deep = md.depth === 'ushort';
  const { data, info } = await sharp(file).removeAlpha().raw({ depth: deep ? 'ushort' : 'uchar' }).toBuffer({ resolveWithObject: true });
  const n = info.width * info.height, c = info.channels, o = plane(info.width, info.height);
  if (deep) { const u = new Uint16Array(data.buffer, data.byteOffset, data.byteLength / 2); for (let i = 0; i < n; i++) o.d[i] = u[i * c]! / 65535; }
  else for (let i = 0; i < n; i++) o.d[i] = data[i * c]! / 255;
  return o;
}

/** Area-average resample with wrap-around; handles any ratio, both up and down. */
export function resize(p: Plane, w: number, h: number): Plane {
  if (p.w === w && p.h === h) return { w, h, d: p.d.slice() };
  const axis = (src: Float32Array, sw: number, sh: number, dw: number): Float32Array => {
    const out = new Float32Array(dw * sh), s = sw / dw;
    // tent filter of radius max(1, s) source pixels
    const r = Math.max(1, s);
    for (let x = 0; x < dw; x++) {
      const c = (x + 0.5) * s - 0.5, a = Math.ceil(c - r), b = Math.floor(c + r);
      const idx: number[] = [], wt: number[] = []; let sum = 0;
      for (let i = a; i <= b; i++) { const k = s > 1.01 ? boxTent(i - c, s) : Math.max(0, 1 - Math.abs(i - c)); if (k > 0) { idx.push(((i % sw) + sw) % sw); wt.push(k); sum += k; } }
      for (let y = 0; y < sh; y++) { let v = 0; for (let k = 0; k < idx.length; k++) v += src[y * sw + idx[k]!]! * wt[k]!; out[y * dw + x] = v / sum; }
    }
    return out;
  };
  const transpose = (src: Float32Array, sw: number, sh: number) => { const o = new Float32Array(sw * sh); for (let y = 0; y < sh; y++) for (let x = 0; x < sw; x++) o[x * sh + y] = src[y * sw + x]!; return o; };
  const a = axis(p.d, p.w, p.h, w), b = transpose(a, w, p.h), c = axis(b, p.h, w, h);
  return { w, h, d: transpose(c, h, w) };
}
/** Slightly sharper than a tent for minification: box of width s softened at its ends. */
function boxTent(d: number, s: number): number { const e = s / 2, q = Math.abs(d); return q <= e - 0.5 ? 1 : q >= e + 0.5 ? 0 : e + 0.5 - q; }

export const resizeRgb = (p: Rgb, w: number, h: number): Rgb => {
  const f = (d: Float32Array) => resize({ w: p.w, h: p.h, d }, w, h).d;
  return { w, h, r: f(p.r), g: f(p.g), b: f(p.b) };
};

/** Wrapped Gaussian blur (three box passes); sigma in pixels. */
export function blur(p: Plane, sigma: number): Plane {
  if (sigma < 0.3) return { ...p, d: p.d.slice() };
  // very wide blurs run on a reduced copy
  if (sigma > 24 && p.w >= 128 && p.h >= 128) { const k = Math.min(8, Math.floor(sigma / 8)); const s = resize(p, Math.round(p.w / k), Math.round(p.h / k)); return resize(blur(s, sigma / k), p.w, p.h); }
  const ideal = Math.sqrt((12 * sigma * sigma) / 3 + 1); let wl = Math.floor(ideal); if (wl % 2 === 0) wl--; const wu = wl + 2;
  const m = Math.round((12 * sigma * sigma - 3 * wl * wl - 12 * wl - 9) / (-4 * wl - 4));
  let cur = p.d.slice();
  const tmp = new Float32Array(p.w * p.h);
  for (let pass = 0; pass < 3; pass++) {
    const r = ((pass < m ? wl : wu) - 1) / 2;
    boxH(cur, tmp, p.w, p.h, r); boxV(tmp, cur, p.w, p.h, r);
  }
  return { w: p.w, h: p.h, d: cur };
}
function boxH(s: Float32Array, o: Float32Array, w: number, h: number, r: number) {
  const n = 2 * r + 1;
  for (let y = 0; y < h; y++) {
    const q = y * w; let sum = 0;
    for (let i = -r; i <= r; i++) sum += s[q + (((i % w) + w) % w)]!;
    for (let x = 0; x < w; x++) { o[q + x] = sum / n; sum += s[q + ((x + r + 1) % w)]! - s[q + ((((x - r) % w) + w) % w)]!; }
  }
}
function boxV(s: Float32Array, o: Float32Array, w: number, h: number, r: number) {
  const n = 2 * r + 1, sum = new Float32Array(w);
  for (let i = -r; i <= r; i++) { const q = (((i % h) + h) % h) * w; for (let x = 0; x < w; x++) sum[x]! += s[q + x]!; }
  for (let y = 0; y < h; y++) {
    const q = y * w, a = ((y + r + 1) % h) * w, b = ((((y - r) % h) + h) % h) * w;
    for (let x = 0; x < w; x++) { o[q + x] = sum[x]! / n; sum[x]! += s[a + x]! - s[b + x]!; }
  }
}

export const mean = (d: Float32Array): number => { let s = 0; for (let i = 0; i < d.length; i++) s += d[i]!; return s / d.length; };
export function percentile(d: Float32Array, q: number[]): number[] {
  const step = Math.max(1, Math.floor(d.length / 200_000)), a = new Float32Array(Math.floor(d.length / step));
  for (let i = 0; i < a.length; i++) a[i] = d[i * step]!;
  a.sort();
  return q.map((x) => a[Math.min(a.length - 1, Math.max(0, Math.round(x * (a.length - 1))))]!);
}

/** Repeat a tile kx × ky times. */
export function repeat(p: Plane, kx: number, ky: number): Plane {
  const o = plane(p.w * kx, p.h * ky);
  for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) o.d[y * o.w + x] = p.d[(y % p.h) * p.w + (x % p.w)]!;
  return o;
}
export const repeatRgb = (p: Rgb, kx: number, ky: number): Rgb => {
  const f = (d: Float32Array) => repeat({ w: p.w, h: p.h, d }, kx, ky).d;
  return { w: p.w * kx, h: p.h * ky, r: f(p.r), g: f(p.g), b: f(p.b) };
};

/** Bilinear wrapped lookup. */
export function sample(p: Plane, x: number, y: number): number {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, w = p.w, h = p.h;
  const xa = ((x0 % w) + w) % w, xb = (xa + 1) % w, ya = (((y0 % h) + h) % h) * w, yb = ((((y0 + 1) % h) + h) % h) * w;
  return (p.d[ya + xa]! * (1 - fx) + p.d[ya + xb]! * fx) * (1 - fy) + (p.d[yb + xa]! * (1 - fx) + p.d[yb + xb]! * fx) * fy;
}

/** Periodic gradient noise, `n` cells across the tile, value roughly -1..1. Deterministic. */
export function tileNoise(w: number, h: number, n: number, seed: number): Plane {
  const g = new Float32Array(n * n * 2); let a = seed | 0;
  const rnd = () => { a = (a + 0x6d2b79f5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  for (let i = 0; i < n * n; i++) { const q = rnd() * Math.PI * 2; g[i * 2] = Math.cos(q); g[i * 2 + 1] = Math.sin(q); }
  const o = plane(w, h), f = (t: number) => t * t * t * (t * (t * 6 - 15) + 10);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const u = (x / w) * n, v = (y / h) * n, i = Math.floor(u), j = Math.floor(v), fx = u - i, fy = v - j;
    const dot = (ii: number, jj: number) => { const k = (((jj % n) + n) % n) * n + (((ii % n) + n) % n); return g[k * 2]! * (u - ii) + g[k * 2 + 1]! * (v - jj); };
    const s = f(fx), t = f(fy);
    o.d[y * w + x] = 1.5 * ((dot(i, j) * (1 - s) + dot(i + 1, j) * s) * (1 - t) + (dot(i, j + 1) * (1 - s) + dot(i + 1, j + 1) * s) * t);
  }
  return o;
}

const q8 = (v: number) => (v <= 0 ? 0 : v >= 1 ? 255 : Math.round(v * 255));
/** Interleave three 0..1 planes into an 8-bit sharp image. */
export function to8(w: number, h: number, r: Float32Array, g: Float32Array, b: Float32Array, srgb = false): Sharp {
  const o = Buffer.allocUnsafe(w * h * 3), f = srgb ? (v: number) => q8(toSrgb(clamp(v))) : q8;
  for (let i = 0; i < w * h; i++) { o[i * 3] = f(r[i]!); o[i * 3 + 1] = f(g[i]!); o[i * 3 + 2] = f(b[i]!); }
  return sharp(o, { raw: { width: w, height: h, channels: 3 } });
}

/** In-place radix-2 FFT of a complex line (n a power of two). */
function fft(re: Float64Array, im: Float64Array, inv: boolean) {
  const n = re.length;
  for (let i = 1, j = 0; i < n; i++) { let b = n >> 1; for (; j & b; b >>= 1) j ^= b; j ^= b; if (i < j) { [re[i], re[j]] = [re[j]!, re[i]!]; [im[i], im[j]] = [im[j]!, im[i]!]; } }
  for (let len = 2; len <= n; len <<= 1) {
    const a = ((inv ? 2 : -2) * Math.PI) / len, wr = Math.cos(a), wi = Math.sin(a), half = len >> 1;
    for (let i = 0; i < n; i += len) { let cr = 1, ci = 0; for (let k = 0; k < half; k++) { const p = i + k, q = p + half, xr = re[q]! * cr - im[q]! * ci, xi = re[q]! * ci + im[q]! * cr; re[q] = re[p]! - xr; im[q] = im[p]! - xi; re[p]! += xr; im[p]! += xi; const t = cr * wr - ci * wi; ci = cr * wi + ci * wr; cr = t; } }
  }
  if (inv) for (let i = 0; i < n; i++) { re[i]! /= n; im[i]! /= n; }
}
function fft2(re: Float64Array, im: Float64Array, w: number, h: number, inv: boolean) {
  const r = new Float64Array(w), i = new Float64Array(w), r2 = new Float64Array(h), i2 = new Float64Array(h);
  for (let y = 0; y < h; y++) { r.set(re.subarray(y * w, y * w + w)); i.set(im.subarray(y * w, y * w + w)); fft(r, i, inv); re.set(r, y * w); im.set(i, y * w); }
  for (let x = 0; x < w; x++) { for (let y = 0; y < h; y++) { r2[y] = re[y * w + x]!; i2[y] = im[y * w + x]!; } fft(r2, i2, inv); for (let y = 0; y < h; y++) { re[y * w + x] = r2[y]!; im[y * w + x] = i2[y]!; } }
}

/** Periodic height field whose slopes best match an OpenGL normal map (Frankot–Chellappa). Height is in pixels. */
export function integrate(nx: Plane, ny: Plane): Plane {
  const { w, h } = nx, N = w * h, pr = new Float64Array(N), pi = new Float64Array(N), qr = new Float64Array(N), qi = new Float64Array(N);
  for (let i = 0; i < N; i++) { const a = nx.d[i]!, b = ny.d[i]!, z = Math.sqrt(Math.max(0.04, 1 - a * a - b * b)); pr[i] = -a / z; qr[i] = b / z; }
  fft2(pr, pi, w, h, false); fft2(qr, qi, w, h, false);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, u = (2 * Math.PI * (x < w / 2 ? x : x - w)) / w, v = (2 * Math.PI * (y < h / 2 ? y : y - h)) / h, k = u * u + v * v;
    if (k === 0) { pr[i] = 0; pi[i] = 0; continue; }
    const a = (u * pi[i]! + v * qi[i]!) / k, b = -(u * pr[i]! + v * qr[i]!) / k;
    pr[i] = a; pi[i] = b;
  }
  fft2(pr, pi, w, h, true);
  return { w, h, d: Float32Array.from(pr) };
}

/** OpenGL normals (x, y components) of a periodic height field given in pixels. */
export function slopes(h: Plane, scale = 1): { nx: Plane; ny: Plane } {
  const { w, h: H } = h, nx = plane(w, H), ny = plane(w, H);
  for (let y = 0; y < H; y++) for (let x = 0; x < w; x++) {
    const i = y * w + x, a = -((h.d[y * w + ((x + 1) % w)]! - h.d[y * w + ((x + w - 1) % w)]!) / 2) * scale, b = ((h.d[((y + 1) % H) * w + x]! - h.d[((y + H - 1) % H) * w + x]!) / 2) * scale, l = Math.hypot(a, b, 1);
    nx.d[i] = a / l; ny.d[i] = b / l;
  }
  return { nx, ny };
}
