/** Mean colour of the skin in a picture of somebody, linear light: looks.wgsl finds skin by it, and so it does not shine like cloth. */
export function skinOf(rgba: ArrayLike<number>): [number, number, number] {
  const lin = (v: number): number => ((v /= 255) <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4), sum = [0, 0, 0]; let n = 0;
  for (let o = 0; o < rgba.length; o += 4) { const c = [0, 1, 2].map((k) => lin(rgba[o + k]!)), [r, g, b] = c as [number, number, number], grey = (r - Math.min(g, b)) / Math.max(r, 1e-4); if (r < 0.15 || r < g || g < b * 0.92 || grey < 0.35 || grey > 0.8) continue; for (let k = 0; k < 3; k++) sum[k]! += c[k]!; n++; }
  return sum.map((v) => +(v / Math.max(1, n)).toFixed(4)) as [number, number, number];
}
