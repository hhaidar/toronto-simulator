/** Tiny linear-light painter used to compose foliage cells: stamps leaf sprites back to front with contact shadows. */
import type { Sprite } from './sources.ts';
import { toLin, toSrgb } from './sources.ts';

export type RGB = [number, number, number];
/** sRGB 0-255 to linear. */
export const lin = (c: RGB): RGB => [toLin(c[0] / 255), toLin(c[1] / 255), toLin(c[2] / 255)];
export const mixRGB = (a: RGB, b: RGB, t: number): RGB => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];

export interface Stamp {
  s: Sprite;
  /** Petiole position in canvas px, direction of the tip (radians, 0 = +x, y down), length in px. */
  x: number; y: number; ang: number; len: number;
  /** Paint order and depth shading: 0 = back of the cell, 1 = front. */
  z: number;
  /** Foreshortening across the blade (cos of the roll) and extra width. */ roll?: number;
  /** Sideways curvature along the blade. */ bend?: number;
  /** Mean colour to normalise the scan to (linear); omitted = keep the scan's own colour. */ to?: RGB;
  /** Contrast kept from the scan when recolouring. */ keep?: number;
  /** Brightness multiplier. */ gain?: number;
  /** One half of the blade lighter than the other, -1..1. */ fold?: number;
  /** Second colour bleeding in from the margin (autumn). */ edge?: RGB; edgeAmt?: number;
  mirror?: boolean;
}

function sample(m: { w: number; h: number; d: Float32Array }, x: number, y: number, o: Float32Array): void {
  x -= 0.5; y -= 0.5;
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0;
  o[0] = o[1] = o[2] = o[3] = 0;
  for (let j = 0; j < 2; j++) for (let i = 0; i < 2; i++) {
    const px = x0 + i, py = y0 + j;
    if (px < 0 || py < 0 || px >= m.w || py >= m.h) continue;
    const w = (i ? fx : 1 - fx) * (j ? fy : 1 - fy), k = (py * m.w + px) * 4;
    for (let q = 0; q < 4; q++) o[q] = o[q]! + m.d[k + q]! * w;
  }
}

export class Canvas {
  readonly d: Float32Array;
  constructor(readonly w: number, readonly h: number) { this.d = new Float32Array(w * h * 4); }

  /** Draw one leaf over the canvas, first darkening whatever it covers. */
  stamp(o: Stamp, shadow = 0.42): void {
    const { s } = o, L = o.len, W = L * s.aspect * (o.roll ?? 1), c = Math.cos(o.ang), q = Math.sin(o.ang), bend = (o.bend ?? 0) * L;
    // pick the mip whose texels match the target
    let mi = 0;
    while (mi < s.mips.length - 1 && s.mips[mi]!.h > L * 1.5) mi++;
    const m = s.mips[mi]!, soft = s.mips[Math.min(s.mips.length - 1, mi + 3)]!;
    const R = Math.hypot(L, W) + Math.abs(bend) + 6;
    const bx0 = Math.max(0, Math.floor(o.x - R)), bx1 = Math.min(this.w - 1, Math.ceil(o.x + R));
    const by0 = Math.max(0, Math.floor(o.y - R)), by1 = Math.min(this.h - 1, Math.ceil(o.y + R));
    const px = new Float32Array(4), keep = o.keep ?? 0.8, gain = o.gain ?? 1, fold = o.fold ?? 0;
    const inv: RGB = [1 / s.mean[0], 1 / s.mean[1], 1 / s.mean[2]];
    const at = (x: number, y: number, mm: typeof m, grow: number) => {
      const dx = x + 0.5 - o.x, dy = y + 0.5 - o.y;
      const t = (dx * c + dy * q) / L; // 0 petiole … 1 tip
      if (t < -0.08 || t > 1.08) return false;
      let u = (-dx * q + dy * c - bend * t * t) / (W * grow) + (o.mirror ? 1 - s.base : s.base);
      if (u < -0.1 || u > 1.1) return false;
      side = u - 0.5;
      if (o.mirror) u = 1 - u;
      sample(mm, u * mm.w, (1 - t) * mm.h, px);
      return true;
    };
    let side = 0;
    if (shadow > 0) {
      const ox = L * 0.035, oy = L * 0.06;
      for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
        const k = (y * this.w + x) * 4;
        if (this.d[k + 3]! < 0.02 || !at(x - ox, y - oy, soft, 1.05)) continue;
        const f = 1 - shadow * Math.min(1, px[3]!);
        for (let i = 0; i < 3; i++) this.d[k + i]! *= f;
      }
    }
    for (let y = by0; y <= by1; y++) for (let x = bx0; x <= bx1; x++) {
      if (!at(x, y, m, 1)) continue;
      const a = px[3]!;
      if (a < 0.004) continue;
      const k = (y * this.w + x) * 4, sh = gain * (1 + fold * (side > 0 ? 0.14 : -0.14));
      for (let i = 0; i < 3; i++) {
        let v = px[i]! / a;
        if (o.to) {
          let T = o.to[i]!;
          if (o.edge) T += (o.edge[i]! - T) * Math.min(1, (o.edgeAmt ?? 0.6) * Math.abs(side) * 2.2);
          v = T * Math.pow(Math.max(0.02, v * inv[i]!), keep);
        }
        this.d[k + i] = v * sh * a + this.d[k + i]! * (1 - a);
      }
      this.d[k + 3] = a + this.d[k + 3]! * (1 - a);
    }
  }

  /** Tapered twig along a polyline of [x, y, radius] in px, lit from the upper left. */
  stroke(p: [number, number, number][], col: RGB, shade = 1, shadow = 0.3): void {
    for (const pass of shadow > 0 ? [0, 1] : [1]) for (let i = 0; i < p.length - 1; i++) {
      const [x0, y0, r0] = p[i]!, [x1, y1, r1] = p[i + 1]!, dx = x1 - x0, dy = y1 - y0, l2 = dx * dx + dy * dy || 1, il = 1 / Math.sqrt(l2);
      const off = pass ? 0 : 2.5, R = Math.max(r0, r1) + 3 + off;
      for (let y = Math.max(0, Math.floor(Math.min(y0, y1) - R)); y <= Math.min(this.h - 1, Math.max(y0, y1) + R); y++)
        for (let x = Math.max(0, Math.floor(Math.min(x0, x1) - R)); x <= Math.min(this.w - 1, Math.max(x0, x1) + R); x++) {
          const ax = x + 0.5 - off - x0, ay = y + 0.5 - off - y0, t = Math.min(1, Math.max(0, (ax * dx + ay * dy) / l2));
          const ex = ax - t * dx, ey = ay - t * dy, dist = Math.hypot(ex, ey), r = r0 + (r1 - r0) * t;
          const a = Math.min(1, Math.max(0, r - dist + 0.5)), k = (y * this.w + x) * 4;
          if (a <= 0) continue;
          if (!pass) { if (this.d[k + 3]! > 0.02) for (let q = 0; q < 3; q++) this.d[k + q]! *= 1 - shadow * a; continue; }
          const s = (ax * -dy + ay * dx) * il / Math.max(0.6, r), lit = shade * (1 - 0.42 * s * Math.sign(dx || 1)) * (0.92 + 0.16 * hash(x >> 1, y >> 1));
          for (let q = 0; q < 3; q++) this.d[k + q] = col[q]! * lit * a + this.d[k + q]! * (1 - a);
          this.d[k + 3] = a + this.d[k + 3]! * (1 - a);
        }
    }
  }

  /** Box-downsample by 2 (premultiplied, so edges stay clean). */
  half(): Canvas {
    const o = new Canvas(this.w >> 1, this.h >> 1);
    for (let y = 0; y < o.h; y++) for (let x = 0; x < o.w; x++) for (let q = 0; q < 4; q++)
      o.d[(y * o.w + x) * 4 + q] = (this.d[(y * 2 * this.w + x * 2) * 4 + q]! + this.d[(y * 2 * this.w + x * 2 + 1) * 4 + q]! + this.d[((y * 2 + 1) * this.w + x * 2) * 4 + q]! + this.d[((y * 2 + 1) * this.w + x * 2 + 1) * 4 + q]!) / 4;
    return o;
  }

  /** Fade alpha to zero in a frame so cells stay isolated. */
  frame(px: number, sides: { l?: boolean; r?: boolean; t?: boolean; b?: boolean } = {}): void {
    const { l = true, r = true, t = true, b = true } = sides;
    for (let y = 0; y < this.h; y++) for (let x = 0; x < this.w; x++) {
      const e = Math.min(l ? x : 1e9, r ? this.w - 1 - x : 1e9, t ? y : 1e9, b ? this.h - 1 - y : 1e9);
      if (e >= px) continue;
      const f = Math.max(0, (e - 2) / (px - 2)), k = (y * this.w + x) * 4;
      for (let q = 0; q < 4; q++) this.d[k + q]! *= f > 0.5 ? 1 : f * 2 * 0.98;
      if (e < 3) for (let q = 0; q < 4; q++) this.d[k + q] = 0;
    }
  }

  /** Share of texels passing an alpha test. */
  coverage(cut = 0.5): number { let n = 0; for (let i = 3; i < this.d.length; i += 4) if (this.d[i]! >= cut) n++; return n / (this.w * this.h); }

  /**
   * Straight-alpha sRGB bytes with colour pushed outwards into the transparent area (pull-push), so mips never pull in
   * black or white.
   */
  toBytes(): Uint8Array {
    interface L { w: number; h: number; c: Float32Array; a: Float32Array }
    const top: L = { w: this.w, h: this.h, c: new Float32Array(this.w * this.h * 3), a: new Float32Array(this.w * this.h) };
    for (let i = 0; i < this.w * this.h; i++) { const a = this.d[i * 4 + 3]!; top.a[i] = a; for (let q = 0; q < 3; q++) top.c[i * 3 + q] = this.d[i * 4 + q]!; }
    const lv: L[] = [top];
    while (lv.at(-1)!.w > 1 || lv.at(-1)!.h > 1) {
      const p = lv.at(-1)!, w = Math.max(1, (p.w + 1) >> 1), h = Math.max(1, (p.h + 1) >> 1), n: L = { w, h, c: new Float32Array(w * h * 3), a: new Float32Array(w * h) };
      for (let y = 0; y < p.h; y++) for (let x = 0; x < p.w; x++) { const i = y * p.w + x, j = (y >> 1) * w + (x >> 1); n.a[j]! += p.a[i]!; for (let q = 0; q < 3; q++) n.c[j * 3 + q]! += p.c[i * 3 + q]!; }
      for (let j = 0; j < w * h; j++) if (n.a[j]! > 1) { const f = 1 / n.a[j]!; n.a[j] = 1; for (let q = 0; q < 3; q++) n.c[j * 3 + q]! *= f; }
      lv.push(n);
    }
    for (let l = lv.length - 2; l >= 0; l--) {
      const f = lv[l]!, c = lv[l + 1]!;
      for (let y = 0; y < f.h; y++) for (let x = 0; x < f.w; x++) {
        const i = y * f.w + x, a = f.a[i]!;
        if (a >= 1) continue;
        // bilinear from the coarser level
        const gx = Math.min(c.w - 1, Math.max(0, x / 2 - 0.25)), gy = Math.min(c.h - 1, Math.max(0, y / 2 - 0.25)), x0 = Math.floor(gx), y0 = Math.floor(gy), x1 = Math.min(c.w - 1, x0 + 1), y1 = Math.min(c.h - 1, y0 + 1), fx = gx - x0, fy = gy - y0;
        for (let q = 0; q < 3; q++) {
          const v = (c.c[(y0 * c.w + x0) * 3 + q]! * (1 - fx) + c.c[(y0 * c.w + x1) * 3 + q]! * fx) * (1 - fy) + (c.c[(y1 * c.w + x0) * 3 + q]! * (1 - fx) + c.c[(y1 * c.w + x1) * 3 + q]! * fx) * fy;
          f.c[i * 3 + q] = f.c[i * 3 + q]! + v * (1 - a);
        }
        f.a[i] = 1;
      }
    }
    const out = new Uint8Array(this.w * this.h * 4);
    for (let i = 0; i < this.w * this.h; i++) {
      for (let q = 0; q < 3; q++) out[i * 4 + q] = Math.round(255 * Math.min(1, Math.max(0, toSrgb(top.c[i * 3 + q]!))));
      out[i * 4 + 3] = Math.round(255 * Math.min(1, this.d[i * 4 + 3]!));
    }
    return out;
  }
}

export function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(s, 2147483647 / 3 | 0);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

/** Smooth value noise, optionally wrapping in x. */
export function noise(x: number, y: number, wrapX = 0, s = 0): number {
  const x0 = Math.floor(x), y0 = Math.floor(y), fx = x - x0, fy = y - y0, u = fx * fx * (3 - 2 * fx), v = fy * fy * (3 - 2 * fy);
  const h = (i: number, j: number) => hash(wrapX ? ((i % wrapX) + wrapX) % wrapX : i, j, s);
  return (h(x0, y0) * (1 - u) + h(x0 + 1, y0) * u) * (1 - v) + (h(x0, y0 + 1) * (1 - u) + h(x0 + 1, y0 + 1) * u) * v;
}
