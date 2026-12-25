/**
 * A canvas for programs without a browser: it can fill polygons with one colour and give the pixels back, nothing else. That is all buildGround()
 * needs for its map of what lies where, so whoever imports this before calling it gets the same ground as the running city.
 */
class Flat {
  fillStyle = '#000000'; imageSmoothingEnabled = false; private rings: number[][] = []; private readonly px: Uint8ClampedArray;
  constructor(private readonly w: number, private readonly h: number) { this.px = new Uint8ClampedArray(w * h * 4); }
  private colour(): [number, number, number] { const s = this.fillStyle, m = /^rgb\((\d+),(\d+),(\d+)\)$/.exec(s); return m ? [Number(m[1]), Number(m[2]), Number(m[3])] : [1, 3, 5].map((i) => parseInt(s.slice(i, i + 2), 16)) as [number, number, number]; }
  private row(y: number, a: number, b: number, c: readonly [number, number, number]): void { for (let o = (y * this.w + a) * 4, e = (y * this.w + b) * 4; o < e; o += 4) { this.px[o] = c[0]; this.px[o + 1] = c[1]; this.px[o + 2] = c[2]; this.px[o + 3] = 255; } }
  fillRect(x: number, y: number, w: number, h: number): void { const c = this.colour(); for (let j = y; j < y + h; j++) this.row(j, x, x + w, c); }
  beginPath(): void { this.rings = []; }
  moveTo(x: number, y: number): void { this.rings.push([x, y]); }
  lineTo(x: number, y: number): void { this.rings.at(-1)!.push(x, y); }
  closePath(): void { /* rings are closed anyway */ }
  /** Even-odd, by the middle of each pixel. */
  fill(): void {
    const c = this.colour(); let lo = Infinity, hi = -Infinity; for (const r of this.rings) for (let i = 1; i < r.length; i += 2) { lo = Math.min(lo, r[i]!); hi = Math.max(hi, r[i]!); }
    const cross: number[] = []; for (let j = Math.max(0, Math.ceil(lo - 0.5)); j <= Math.min(this.h - 1, Math.floor(hi - 0.5)); j++) {
      const y = j + 0.5; cross.length = 0;
      for (const r of this.rings) for (let i = 0, k = r.length - 2; i < r.length; k = i, i += 2) { const ya = r[k + 1]!, yb = r[i + 1]!; if (ya > y !== yb > y) cross.push(r[k]! + ((r[i]! - r[k]!) * (y - ya)) / (yb - ya)); }
      cross.sort((a, b) => a - b); for (let i = 0; i + 1 < cross.length; i += 2) { const a = Math.max(0, Math.ceil(cross[i]! - 0.5)), b = Math.min(this.w, Math.floor(cross[i + 1]! - 0.5) + 1); if (b > a) this.row(j, a, b, c); }
    }
  }
  getImageData(): { data: Uint8ClampedArray } { return { data: this.px.slice() }; }
}
(globalThis as { OffscreenCanvas?: unknown }).OffscreenCanvas ??= class { private readonly flat: Flat; constructor(w: number, h: number) { this.flat = new Flat(w, h); } getContext(): Flat { return this.flat; } };
export {};
