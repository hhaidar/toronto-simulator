/**
 * Top-down maps of the baked streets, for checking by eye.
 *
 *   bun tools/data/streets-map.ts --out /abs/dir              the standard set (whole area + corners)
 *   bun tools/data/streets-map.ts --out /abs/dir --at=160,-60 --span 160 --name king-bay
 *   … --graph true --walk true --walls true --props false --decks false --in /abs/streets.json
 */
import { mkdirSync, readFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import sharp from 'sharp';
import { WORLD } from '../../src/shared/geo-ref.ts';
import type { BuildingsFile, Poly, StreetsFile } from '../../src/shared/city-types.ts';
import { baked } from '../lib/where.ts';

export interface View { name: string; x0: number; z0: number; x1: number; z1: number; px: number }

/** Tiny SVG canvas in world metres: x right, z down (so north is up). */
export class Canvas {
  private out: string[] = [];
  readonly s: number;
  constructor(readonly v: View, bg = '#e9e6df') {
    this.s = v.px / (v.x1 - v.x0);
    this.out.push(`<rect width="100%" height="100%" fill="${bg}"/>`);
  }
  get h() { return Math.round((this.v.z1 - this.v.z0) * this.s); }
  private X = (x: number) => ((x - this.v.x0) * this.s).toFixed(2);
  private Z = (z: number) => ((z - this.v.z0) * this.s).toFixed(2);
  seen(p: number[], pad = 5): boolean {
    let a = Infinity, b = Infinity, c = -Infinity, d = -Infinity;
    for (let i = 0; i < p.length; i += 2) { a = Math.min(a, p[i]!); c = Math.max(c, p[i]!); b = Math.min(b, p[i + 1]!); d = Math.max(d, p[i + 1]!); }
    return a <= this.v.x1 + pad && c >= this.v.x0 - pad && b <= this.v.z1 + pad && d >= this.v.z0 - pad;
  }
  private path(p: number[], close: boolean): string {
    let s = '';
    for (let i = 0; i < p.length; i += 2) s += `${i ? 'L' : 'M'}${this.X(p[i]!)} ${this.Z(p[i + 1]!)}`;
    return close ? s + 'Z' : s;
  }
  poly(p: Poly, fill: string, stroke = 'none', w = 0.1, extra = ''): void {
    if (!this.seen(p.outer)) return;
    this.out.push(`<path d="${[p.outer, ...(p.holes ?? [])].map((r) => this.path(r, true)).join('')}" fill="${fill}" fill-rule="evenodd" stroke="${stroke}" stroke-width="${(w * this.s).toFixed(2)}" ${extra}/>`);
  }
  line(p: number[], stroke: string, w = 0.12, dash?: number[], extra = ''): void {
    if (p.length < 4 || !this.seen(p)) return;
    this.out.push(`<path d="${this.path(p, false)}" fill="none" stroke="${stroke}" stroke-width="${Math.max(0.5, w * this.s).toFixed(2)}" ${dash ? `stroke-dasharray="${dash.map((d) => (d * this.s).toFixed(2)).join(' ')}"` : ''} ${extra}/>`);
  }
  dot(x: number, z: number, r: number, fill: string, stroke = 'none'): void {
    if (!this.seen([x, z], r)) return;
    this.out.push(`<circle cx="${this.X(x)}" cy="${this.Z(z)}" r="${Math.max(0.8, r * this.s).toFixed(2)}" fill="${fill}" stroke="${stroke}" stroke-width="1"/>`);
  }
  text(x: number, z: number, t: string, px = 11, fill = '#111', rot = 0): void {
    if (!this.seen([x, z], 0)) return;
    this.out.push(`<text x="${this.X(x)}" y="${this.Z(z)}" font-family="Helvetica" font-size="${px}" fill="${fill}" text-anchor="middle" dominant-baseline="middle" stroke="#fff" stroke-width="${px / 6}" paint-order="stroke" transform="rotate(${rot} ${this.X(x)} ${this.Z(z)})">${t.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</text>`);
  }
  async save(path: string): Promise<void> {
    // 10 m scale bar
    const L = [10, 20, 50, 100, 200, 500].find((d) => d * this.s > 70) ?? 500;
    this.out.push(`<g transform="translate(12 ${this.h - 14})"><rect x="-4" y="-16" width="${L * this.s + 44}" height="24" fill="#fff" opacity=".8"/><path d="M0 0H${L * this.s}" stroke="#000" stroke-width="2"/><text x="${L * this.s + 4}" y="4" font-family="Helvetica" font-size="12">${L} m</text></g>`);
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="${this.v.px}" height="${this.h}">${this.out.join('')}</svg>`;
    await sharp(Buffer.from(svg), { limitInputPixels: false, unlimited: true }).png().toFile(path);
  }
}

export const at = (name: string, x: number, z: number, span: number, px = 1500): View => ({ name, x0: x - span / 2, x1: x + span / 2, z0: z - span / 2, z1: z + span / 2, px });

/** The corners everybody knows, in world metres. */
export const VIEWS: View[] = [
  { name: 'all', x0: WORLD.minX - 80, x1: WORLD.maxX + 80, z0: WORLD.minZ - 80, z1: WORLD.maxZ + 80, px: 2600 },
  at('king-bay', 110, -159, 170), at('yonge-dundas', 330, -965, 200), at('queens-quay-york', -155, 755, 240), at('spadina-queen', -1132, -542, 190), at('front-bay', 114, 150, 200),
  at('city-hall', -60, -680, 320), at('sugar-beach', 960, 700, 320), at('university-queen', -313, -540, 190), at('york-lakeshore', -170, 600, 320), at('front-university', -200, 90, 300),
];

const COL = { road: '#5b5f66', sidewalk: '#d9d5cc', plaza: '#d8b98f', grass: '#8fbf6b', lot: '#9a9da3', lake: '#6fa3c8', pool: '#4fc3e8', boardwalk: '#b9834a' };

export interface Show { graph?: boolean; walk?: boolean; props?: boolean; decks?: boolean; /** footprints from buildings.json */ walls?: Poly[] }

export function drawStreets(c: Canvas, s: StreetsFile, o: Show = {}): void {
  const big = c.s > 2.5;
  for (const k of ['lake', 'sidewalk', 'road', 'lot', 'plaza', 'grass', 'boardwalk', 'pool'] as const) for (const p of s[k]) c.poly(p, COL[k], big ? '#0004' : 'none', 0.08);
  const x = s as StreetsFile & { sand?: Poly[]; columns?: [number, number, number][] };
  for (const p of x.sand ?? []) c.poly(p, '#f0dfa8', big ? '#0004' : 'none', 0.08);
  for (const q of x.columns ?? []) c.dot(q[0], q[1], 0.6, '#222');
  for (const t of s.tram) c.line(t, '#2a2a2a', big ? 0.12 : 0.6);
  for (const m of s.markings) {
    if (m.t <= 1) c.line(m.p, m.t ? '#f2c230' : '#fff', m.w ?? 0.12, m.dash);
    else if (m.t === 2) c.poly({ outer: m.p }, '#fff');
    else if (m.t === 3) c.poly({ outer: m.p }, '#3aa757');
    else { const [x, z, dx, dz] = m.p as [number, number, number, number]; c.line([x - dx * 1.4, z - dz * 1.4, x + dx * 1.4, z + dz * 1.4], m.t === 7 ? '#cfc' : '#fff', 0.25); c.dot(x + dx * 1.4, z + dz * 1.4, 0.35, m.t === 4 ? '#fff' : m.t === 5 ? '#ff8' : m.t === 6 ? '#8ff' : '#cfc'); }
  }
  for (const p of o.walls ?? []) c.poly(p, '#7a3b2e', '#5a1f14', 0.15, 'fill-opacity="0.45"');
  if (o.decks !== false) for (const d of s.decks) c.poly(d.poly, d.kind === 'rail' ? '#8a6d5a' : d.kind === 'footbridge' ? '#c07' : '#7c8aa0', '#222', 0.2, 'opacity="0.45"');
  for (const t of s.rail) c.line(t, '#402010', big ? 0.2 : 0.7);
  if (o.props !== false) {
    for (const t of s.trees) c.dot(t[0], t[1], big ? t[3] : t[3] * 0.8, t[4] === 5 || t[4] === 6 ? '#1f5d3a66' : '#2f8f3a55', big ? '#2f8f3a' : 'none');
    for (const l of s.lamps) { c.dot(l[0], l[1], 0.35, l[3] ? '#ff8a00' : '#ffd400', '#000'); if (big) c.line([l[0], l[1], l[0] - Math.sin(l[2]) * 2, l[1] - Math.cos(l[2]) * 2], '#ffd400', 0.12); }
    for (const l of s.signals) { c.dot(l[0], l[1], 0.4, '#f00', '#000'); if (big) c.line([l[0], l[1], l[0] - Math.sin(l[2]) * 3, l[1] - Math.cos(l[2]) * 3], '#f00', 0.15); }
    for (const f of s.furniture) { c.dot(f[1], f[2], 0.4, '#7b2ff7'); if (c.s > 6) c.text(f[1], f[2] - 0.9, f[0].replace('_', ' '), 8, '#4a10a0'); }
    for (const t of s.stops) { c.dot(t.x, t.z, 0.9, t.kind === 'subway' ? '#000' : t.kind === 'bus' ? '#06c' : '#c00', '#fff'); if (c.s > 3) c.text(t.x, t.z - 1.6, t.name, 9, '#900'); }
  }
  if (o.graph) {
    for (const e of s.edges) { c.line(e.pts, e.back === 0 ? '#ff2d95' : '#ff9500', big ? 0.25 : 1.2); const m = Math.floor(e.pts.length / 4) * 2; if (big) c.text((e.pts[m - 2]! + e.pts[m]!) / 2 || e.pts[m]!, (e.pts[m - 1]! + e.pts[m + 1]!) / 2 || e.pts[m + 1]!, `${e.fwd}/${e.back} ${e.width.toFixed(1)}`, 10, '#a03'); }
    for (const n of s.nodes) c.dot(n.x, n.z, big ? 0.8 : 3, n.signal ? '#e00' : '#06f', '#fff');
  }
  if (o.walk) {
    for (const e of s.walkEdges) { const a = s.walkNodes[e.a]!, b = s.walkNodes[e.b]!; c.line([a.x, a.z, b.x, b.z], e.kind === 1 ? '#d00' : e.kind === 2 ? '#0a7' : '#00f', big ? 0.18 : 1); }
    if (big) for (const n of s.walkNodes) c.dot(n.x, n.z, 0.22, '#00f');
  }
}

/** Draw the standard set. */
export async function drawAll(dir: string, s: StreetsFile, o: Show = {}): Promise<void> {
  mkdirSync(dir, { recursive: true });
  for (const v of VIEWS) { const c = new Canvas(v); drawStreets(c, s, o); await c.save(join(dir, `${v.name}.png`)); }
}

if (import.meta.main) {
  const { flags } = await import('../lib/browser.ts');
  const { f } = flags();
  const dir = resolve(f.out ?? '.');
  mkdirSync(dir, { recursive: true });
  const s = JSON.parse(readFileSync(resolve(f.in ?? baked('streets.json')), 'utf8')) as StreetsFile;
  const walls = f.walls === 'true' ? (JSON.parse(readFileSync(baked('buildings.json'), 'utf8')) as BuildingsFile).buildings.filter((b) => b.y0 < 2.4 && b.tier !== 1) : undefined;
  const views = f.at ? [at(f.name ?? 'view', ...(f.at.split(',').map(Number) as [number, number]), Number(f.span ?? 160), Number(f.px ?? 1500))] : VIEWS;
  for (const v of views) {
    const c = new Canvas(v);
    drawStreets(c, s, { graph: f.graph === 'true', walk: f.walk === 'true', props: f.props !== 'false', decks: f.decks !== 'false', ...(walls ? { walls } : {}) });
    await c.save(join(dir, `${v.name}.png`));
    console.log('wrote', join(dir, `${v.name}.png`));
  }
}
