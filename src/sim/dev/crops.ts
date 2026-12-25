/** Contact sheet of network crops: bun crops.ts out.png px span x,z x,z … */
import sharp from 'sharp';
import { loadStreets, drawNet } from './net.ts';
import { Net } from '../lanes.ts';
import { tramRoutes } from '../tracks.ts';
import { Mask } from '../util.ts';
import { Canvas, drawBase } from './draw.ts';
const [out, pxs, spans, ...pts] = process.argv.slice(2) as [string, string, string, ...string[]];
const px = Number(pxs), s = loadStreets(false), m = new Mask(0.5); for (const p of s.road) m.fill(p);
const net = new Net(s, m, tramRoutes(s)), cols = pts.length <= 2 ? pts.length : pts.length <= 4 ? 2 : 3, rows = Math.ceil(pts.length / cols), parts: { input: Buffer; left: number; top: number }[] = [];
for (let i = 0; i < pts.length; i++) {
  const [x, z, sp] = pts[i]!.split(',').map(Number) as [number, number, number?], h = (sp ?? Number(spans)) / 2, c = new Canvas(x - h, z - h, x + h, z + h, px);
  drawBase(c, s); for (const t of s.tram) c.line(t, '#000', 0.1); drawNet(c, net); c.text(x - h + 2, z - h + 5, pts[i]!, h / 9, '#000');
  parts.push({ input: Buffer.from(await c.png()), left: (i % cols) * (px + 6), top: Math.floor(i / cols) * (px + 6) });
}
await sharp({ create: { width: cols * (px + 6), height: rows * (px + 6), channels: 3, background: '#fff' } }).composite(parts).png().toFile(out);
