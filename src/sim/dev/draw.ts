/** Top-down debug pictures: an SVG canvas in world metres (north up), rasterised with sharp. */
import sharp from 'sharp';
import type { Poly, StreetsFile } from '../../shared/city-types.ts';

export class Canvas {
  private out: string[] = [];
  readonly s: number; readonly h: number;
  constructor(readonly x0: number, readonly z0: number, readonly x1: number, readonly z1: number, readonly px: number, bg: string | null = '#e4e0d8') {
    this.s = px / (x1 - x0); this.h = Math.round((z1 - z0) * this.s);
    if (bg) this.out.push(`<rect width="100%" height="100%" fill="${bg}"/>`);
  }
  X = (x: number): string => ((x - this.x0) * this.s).toFixed(1);
  Z = (z: number): string => ((z - this.z0) * this.s).toFixed(1);
  sees(x: number, z: number, r = 5): boolean { return x > this.x0 - r && x < this.x1 + r && z > this.z0 - r && z < this.z1 + r; }
  private seesAny(p: ArrayLike<number>): boolean { let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity; for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]!); c = Math.max(c, p[i]!); b = Math.min(b, p[i + 1]!); d = Math.max(d, p[i + 1]!); } return a < this.x1 && c > this.x0 && b < this.z1 && d > this.z0; }
  private path(p: ArrayLike<number>, close: boolean): string { let s = ''; for (let i = 0; i < p.length; i += 2) s += `${i ? 'L' : 'M'}${this.X(p[i]!)} ${this.Z(p[i + 1]!)}`; return close ? s + 'Z' : s; }
  poly(p: Poly, fill: string, extra = ''): void { if (this.seesAny(p.outer)) this.out.push(`<path d="${[p.outer, ...(p.holes ?? [])].map((r) => this.path(r, true)).join('')}" fill="${fill}" fill-rule="evenodd" ${extra}/>`); }
  line(p: ArrayLike<number>, stroke: string, w = 0.15, extra = ''): void { if (this.seesAny(p)) this.out.push(`<path d="${this.path(p, false)}" fill="none" stroke="${stroke}" stroke-width="${Math.max(0.6, w * this.s).toFixed(1)}" ${extra}/>`); }
  dot(x: number, z: number, r: number, fill: string, extra = ''): void { if (this.sees(x, z)) this.out.push(`<circle cx="${this.X(x)}" cy="${this.Z(z)}" r="${Math.max(0.7, r * this.s).toFixed(1)}" fill="${fill}" ${extra}/>`); }
  /** Oriented box centred on x,z, facing yaw. */
  box(x: number, z: number, yaw: number, len: number, wid: number, fill: string, extra = ''): void {
    if (!this.sees(x, z, len)) return;
    this.out.push(`<g transform="translate(${this.X(x)} ${this.Z(z)}) rotate(${((-yaw * 180) / Math.PI).toFixed(1)})"><rect x="${((-wid / 2) * this.s).toFixed(1)}" y="${((-len / 2) * this.s).toFixed(1)}" width="${(wid * this.s).toFixed(1)}" height="${(len * this.s).toFixed(1)}" rx="${(0.3 * this.s).toFixed(1)}" fill="${fill}" ${extra}/></g>`);
  }
  text(x: number, z: number, t: string, px = 11, fill = '#111'): void { if (this.sees(x, z, 0)) this.out.push(`<text x="${this.X(x)}" y="${this.Z(z)}" font-family="Helvetica" font-size="${px}" fill="${fill}" text-anchor="middle">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`); }
  raw(s: string): void { this.out.push(s); }
  svg(): Buffer { return Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${this.px}" height="${this.h}">${this.out.join('')}</svg>`); }
  async png(): Promise<Buffer> { return sharp(this.svg(), { limitInputPixels: false, unlimited: true }).png().toBuffer(); }
  async save(path: string): Promise<void> { await sharp(await this.png()).toFile(path); }
}

export function drawBase(c: Canvas, s: StreetsFile): void {
  for (const p of s.lake) c.poly(p, '#8fb7d3');
  for (const p of s.sidewalk) c.poly(p, '#d8d4ca');
  for (const p of s.road) c.poly(p, '#6b6e74');
  for (const p of s.lot) c.poly(p, '#a5a7ab');
  for (const p of s.plaza) c.poly(p, '#d9bf9b');
  for (const p of s.grass) c.poly(p, '#9cc57c');
  for (const p of s.boardwalk) c.poly(p, '#bb8d58');
  for (const p of s.pool) c.poly(p, '#58c3e0');
  for (const m of s.markings) {
    if (m.t <= 1) c.line(m.p, m.t ? '#e3b830' : '#eee', m.w ?? 0.12, m.dash ? `stroke-dasharray="${m.dash.map((d) => (d * c.s).toFixed(1)).join(' ')}"` : '');
    else if (m.t === 2) c.poly({ outer: m.p }, '#eee');
    else if (m.t === 3) c.poly({ outer: m.p }, '#4a9a5c');
  }
  for (const t of s.tram) c.line(t, '#333', 0.12);
  for (const t of s.trees) c.dot(t[0], t[1], 0.35, '#3d7a3d');
  for (const t of s.lamps) c.dot(t[0], t[1], 0.18, '#a90');
  for (const t of s.furniture) c.dot(t[1], t[2], 0.35, '#7b2ff7');
}
