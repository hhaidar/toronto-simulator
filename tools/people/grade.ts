/**
 * Colour corrections on the finished atlas. The source textures were painted for an older, unlit look: skin is too yellow and
 * saturated for physically based light, black cloth and hair is darker than any real fabric, and two garments glow.
 */
import type { AtlasPlan } from './atlas.ts';
import { toLinear, toSrgb } from './atlas.ts';

/** Re-colours a hue range: hue shift in degrees, saturation and value factors. */
export interface Recolor { hue: [number, number]; shift?: number; sat?: number; val?: number }
export interface Grade { /** strength of the skin correction, 1 = normal */ skin?: number; recolor?: Recolor[] }

const ramp = (x: number, a: number, b: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
const band = (x: number, lo: number, hi: number, soft: number) => ramp(x, lo - soft, lo) * (1 - ramp(x, hi, hi + soft));

export function gradeAtlas(px: Uint8Array, plan: AtlasPlan, g: Grade): void {
  const k = g.skin ?? 1, n = plan.size * plan.size;
  for (let o = 0; o < n; o++) {
    const kind = plan.owner[o]! >= 0 ? plan.islands[plan.owner[o]!]!.kind : 'body'; if (kind === 'eye' || kind === 'mouth') continue;
    let r = px[o * 4]! / 255, gr = px[o * 4 + 1]! / 255, b = px[o * 4 + 2]! / 255;
    const mx = Math.max(r, gr, b), mn = Math.min(r, gr, b), d = mx - mn;
    if (d > 0.01) {
      let h = (mx === r ? (((gr - b) / d) % 6) : mx === gr ? (b - r) / d + 2 : (r - gr) / d + 4) * 60, s = d / mx, v = mx; if (h < 0) h += 360;
      const w = band(h, 13, 36, 6) * band(s, 0.32, 0.68, 0.1) * ramp(v, 0.3, 0.62) * k;
      if (w > 0) { h += (20 - h) * Math.min(0.9, 0.35 * w); s *= 1 - 0.11 * w; }
      for (const c of g.recolor ?? []) { const q = band(h, c.hue[0], c.hue[1], 8) * ramp(s, 0.15, 0.4); if (q > 0) { h += (c.shift ?? 0) * q; s *= 1 + ((c.sat ?? 1) - 1) * q; v *= 1 + ((c.val ?? 1) - 1) * q; } }
      if (s > 0.8) s = 0.8 + (s - 0.8) * 0.5; // nothing in a street is a pure display primary
      h = ((h % 360) + 360) % 360 / 60; const f = h - Math.floor(h), p = v * (1 - s), q = v * (1 - s * f), t = v * (1 - s * (1 - f));
      [r, gr, b] = ([[v, t, p], [q, v, p], [p, v, t], [p, q, v], [t, p, v], [v, p, q]] as [number, number, number][])[Math.floor(h) % 6]!;
    }
    // lift of the blacks in linear light
    const L = [toLinear(Math.round(r * 255)), toLinear(Math.round(gr * 255)), toLinear(Math.round(b * 255))] as const, Y = 0.2126 * L[0] + 0.7152 * L[1] + 0.0722 * L[2];
    const m = 1 + 0.6 * Math.exp(-Y / 0.022), c = 0.0025 * Math.exp(-Y / 0.05);
    px[o * 4] = toSrgb(L[0] * m + c); px[o * 4 + 1] = toSrgb(L[1] * m + c); px[o * 4 + 2] = toSrgb(L[2] * m + c);
  }
}
