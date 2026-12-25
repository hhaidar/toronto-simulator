/** Repairs on the source sheets before they are packed. */
import type { Image } from './tga.ts';

/** Copies clean cloth from (dx, dy) over a rectangle with a soft edge (printed words and labels on clothes). */
export function cover(im: Image, x0: number, y0: number, w: number, h: number, dx: number, dy: number): void {
  const src = im.data.slice(), E = Math.min(8, Math.min(w, h) / 7);
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const k = Math.min(1, Math.min(x, w - 1 - x, y, h - 1 - y) / E), o = ((y0 + y) * im.width + x0 + x) * 4, s = ((y0 + y + dy) * im.width + x0 + x + dx) * 4;
    for (let c = 0; c < 3; c++) im.data[o + c] = Math.round(src[o + c]! * (1 - k) + src[s + c]! * k);
  }
}

/** Blur of masked values: mean over a square window, three passes, normalised by the mask. */
function blur(v: Float32Array, m: Float32Array, w: number, h: number, r: number): Float32Array {
  const run = (a: Float32Array): Float32Array => {
    let s = a;
    for (let pass = 0; pass < 3; pass++) for (const [n, len, step, line] of [[h, w, 1, w], [w, h, w, 1]] as const) {
      const d = new Float32Array(s.length);
      for (let i = 0; i < n; i++) { let sum = 0; const at = (k: number) => i * line + k * step; for (let k = 0; k < Math.min(r, len); k++) sum += s[at(k)]!; for (let k = 0; k < len; k++) { if (k + r < len) sum += s[at(k + r)]!; if (k - r - 1 >= 0) sum -= s[at(k - r - 1)]!; d[at(k)] = sum / (2 * r + 1); } }
      s = d;
    }
    return s;
  };
  const a = run(v.map((x, i) => x * m[i]!)), b = run(m); return a.map((x, i) => x / Math.max(1e-4, b[i]!));
}

/**
 * Washes a face: stains on skin (a few centimetres wide, darker or browner than their surroundings) are pulled towards the wide
 * average of the clean skin inside the rectangle. Pores and lines stay, hair and eyes are left alone. `scrub` lists ellipses
 * [cx, cy, rx, ry] with stains so dark that they would pass for hair.
 */
export function even(im: Image, x0: number, y0: number, w: number, h: number, strength: number, scrub: [number, number, number, number][] = []): void {
  const n = w * h, ch = [0, 1, 2].map(() => new Float32Array(n)), at = (i: number) => ((y0 + Math.floor(i / w)) * im.width + x0 + (i % w)) * 4;
  for (let i = 0; i < n; i++) for (let c = 0; c < 3; c++) ch[c]![i] = Math.log(Math.max(4, im.data[at(i) + c]!) / 255);
  const lum = ch[0]!.map((r, i) => 0.3 * r + 0.55 * ch[1]![i]! + 0.15 * ch[2]![i]!), step = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  // skin: brighter than hair, and smooth (beard and brows are busy)
  const flat = new Float32Array(n).fill(1), mean = blur(lum, flat, w, h, 5), dev = blur(lum.map((x, i) => Math.abs(x - mean[i]!)), flat, w, h, 6);
  const sat = blur(lum.map((_, i) => 1 - Math.exp(Math.min(ch[0]![i]!, ch[1]![i]!, ch[2]![i]!) - Math.max(ch[0]![i]!, ch[1]![i]!, ch[2]![i]!))), flat, w, h, 2);
  const inside = (i: number) => Math.max(0, ...scrub.map(([cx, cy, rx, ry]) => 1 - step(Math.hypot((x0 + (i % w) - cx) / rx, (y0 + Math.floor(i / w) - cy) / ry), 0.75, 1)));
  const sure = lum.map((_, i) => step(mean[i]!, Math.log(0.2), Math.log(0.3)) * (1 - step(dev[i]!, 0.07, 0.13))), skin = sure.map((s, i) => Math.max(s, inside(i) * step(sat[i]!, 0.2, 0.3) * step(mean[i]!, Math.log(0.12), Math.log(0.18))));
  // clean skin counts more in the reference: the brighter half
  const sorted = [...lum].filter((_, i) => sure[i]! > 0.8).sort((a, b) => a - b), mid = sorted[Math.floor(sorted.length * 0.55)] ?? -1;
  const clean = sure.map((s, i) => s * step(mean[i]!, mid - 0.18, mid + 0.02));
  const edge = (i: number) => { const x = i % w, y = Math.floor(i / w); return step(Math.min(x, w - 1 - x, y, h - 1 - y), 0, 30); };
  const near = ch.map((v) => blur(v, skin, w, h, 7)), wide = ch.map((v) => blur(v, clean, w, h, 60)), fine = ch.map((v) => blur(v, skin, w, h, 2));
  for (let i = 0; i < n; i++) {
    // specks of dirt are olive: they lack red compared with green. There only the relief of the skin survives, not its colour
    const olive = step(fine[1]![i]! - wide[1]![i]! - (fine[0]![i]! - wide[0]![i]!), 0.02, 0.09), relief = lum[i]! - (0.3 * fine[0]![i]! + 0.55 * fine[1]![i]! + 0.15 * fine[2]![i]!), k = strength * skin[i]! * edge(i);
    for (let c = 0; c < 3; c++) {
      const x = ch[c]![i]!, washed = x + (wide[c]![i]! - near[c]![i]!), scrubbed = wide[c]![i]! + Math.max(-0.05, relief * 0.8), to = washed + (scrubbed - washed) * olive;
      im.data[at(i) + c] = Math.max(0, Math.min(255, Math.round(255 * Math.exp(x + (to - x) * k))));
    }
  }
}

/**
 * Nostrils are painted black. That is right for a modelled nose, but a coarse one is flatter and turns them to the front, so they
 * become dark skin instead. `tris` are the triangles under the nose, `uvs` point into the square image `px`.
 */
export function soften(px: Uint8Array, size: number, uvs: Float32Array, indices: ArrayLike<number>, tris: number[]): void {
  const seen = new Set<number>(), lum = (o: number) => 0.3 * px[o]! + 0.55 * px[o + 1]! + 0.15 * px[o + 2]!;
  for (const t of tris) {
    const p = [0, 1, 2].map((k) => { const v = indices[t * 3 + k]!; return [uvs[v * 2]! * size, uvs[v * 2 + 1]! * size] as const; }), xs = p.map((q) => q[0]), ys = p.map((q) => q[1]);
    const area = (p[1]![0] - p[0]![0]) * (p[2]![1] - p[0]![1]) - (p[1]![1] - p[0]![1]) * (p[2]![0] - p[0]![0]); if (Math.abs(area) < 1e-6) continue;
    for (let y = Math.floor(Math.min(...ys)) - 1; y <= Math.max(...ys) + 1; y++) for (let x = Math.floor(Math.min(...xs)) - 1; x <= Math.max(...xs) + 1; x++) {
      const e = p.map((a, i) => { const b = p[(i + 1) % 3]!; return ((b[0] - a[0]) * (y + 0.5 - a[1]) - (b[1] - a[1]) * (x + 0.5 - a[0])) / area; });
      if (e.every((q) => q > -0.15) && x >= 0 && y >= 0 && x < size && y < size) seen.add(y * size + x);
    }
  }
  const all = [...seen].map((i) => i * 4).sort((a, b) => lum(a) - lum(b)); if (!all.length) return;
  const pick = all.slice(Math.floor(all.length * 0.7)), skin = [0, 1, 2].map((c) => pick.reduce((s, o) => s + px[o + c]!, 0) / pick.length), dark = skin.map((c, i) => c * [0.5, 0.4, 0.36][i]!), floor = 0.3 * dark[0]! + 0.55 * dark[1]! + 0.15 * dark[2]!;
  for (const o of all) { const l = lum(o), k = Math.max(0, Math.min(1, (floor - l) / (floor * 0.5))) * 0.85; for (let c = 0; c < 3; c++) px[o + c] = Math.round(px[o + c]! * (1 - k) + dark[c]! * k); }
}
